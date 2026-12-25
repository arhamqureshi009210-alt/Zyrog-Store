import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { DEFAULT_WEBSITE_CONFIG, OFFICIAL_ZYROG_PRODUCTS } from '../../data/officialCatalog';
import { DEFAULT_BUSINESS_SETTINGS } from '../../data/initialData';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';
import { realtimeHub } from '../realtimeHub';
import { syncStorefrontStockForFragrances } from '../utils/syncStorefrontStock';

function setNoCacheHeaders(res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

export const storefrontRouter = Router();

function isValidImageUrl(raw: unknown): boolean {
  if (raw === null || raw === undefined || raw === '') return true;
  if (typeof raw !== 'string') return false;
  const val = raw.trim();
  if (!val) return true;
  if (val.length > 2_500_000) return false; // max ~1.8MB base64 data URI
  if (val.startsWith('asset:')) return /^asset:[a-z0-9_-]{1,32}$/i.test(val);
  if (val.startsWith('/assets/')) return !val.includes('..');
  if (val.startsWith('https://') || val.startsWith('http://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) return true;
  return false;
}

function slugify(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `perfume-${Date.now()}`;
}

async function getStoredWebsiteConfig(): Promise<WebsiteConfig> {
  const rec = await prisma.setting.findUnique({ where: { key: 'website_config' } });
  if (rec?.value) {
    try {
      return { ...DEFAULT_WEBSITE_CONFIG, ...JSON.parse(rec.value) };
    } catch {}
  }
  return { ...DEFAULT_WEBSITE_CONFIG };
}

async function getEnrichedProducts(includeUnavailable = false): Promise<StorefrontProduct[]> {
  const [rawProducts, fragrances, seededFlag] = await Promise.all([
    prisma.storefrontProduct.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.fragrance.findMany().catch(() => []),
    prisma.setting.findUnique({ where: { key: 'official_storefront_seeded' } }).catch(() => null),
  ]);

  const fragMap = new Map<string, any>();
  for (const f of fragrances || []) {
    fragMap.set(f.id, f);
  }

  const sourceProducts =
    Array.isArray(rawProducts) && (rawProducts.length > 0 || seededFlag?.value === 'true')
      ? rawProducts
      : OFFICIAL_ZYROG_PRODUCTS;

  const staleStockUpdates: Array<{ id: string; stockMl: number }> = [];
  const nowIso = new Date().toISOString();

  const list: StorefrontProduct[] = sourceProducts
    .map((p: any) => {
      const linked = fragMap.get(p.fragranceId);
      const storedStockMl =
        typeof p.stockMl === 'number' && Number.isFinite(p.stockMl)
          ? Math.max(0, p.stockMl)
          : undefined;
      const stockMl = linked
        ? linked.isActive === false
          ? 0
          : Math.max(0, Number(linked.stockMl) || 0)
        : storedStockMl;

      if (linked && p?.id && storedStockMl !== stockMl) {
        staleStockUpdates.push({ id: String(p.id), stockMl: stockMl ?? 0 });
      }

      return {
        id: p.id,
        slug: p.slug || slugify(p.name),
        fragranceId: p.fragranceId,
        name: p.name,
        category: p.category || 'Unisex Perfume',
        collectionType: p.collectionType || 'unisex',
        badge: p.badge || null,
        description: p.description || '',
        topNotes: Array.isArray(p.topNotes) ? p.topNotes : [],
        baseNotes: Array.isArray(p.baseNotes) ? p.baseNotes : [],
        heartNotes: Array.isArray(p.heartNotes) ? p.heartNotes : [],
        imageUrl: p.imageUrl || null,
        bottleAccentHex: p.bottleAccentHex || '#C9A86A',
        liquidColorHex: p.liquidColorHex || '#C47D27',
        capFinish: p.capFinish || 'gold',
        sizes: Array.isArray(p.sizes)
          ? p.sizes.map((s: any) => {
              const sizeMl = Number(s.ml);
              return {
                ml: sizeMl,
                label: s.label || `${sizeMl}ML`,
                price: Number(s.price),
                isAvailable:
                  s.isAvailable !== false && (stockMl === undefined || stockMl >= sizeMl),
              };
            })
          : [],
        isAvailable: p.isAvailable !== false,
        isFeatured: Boolean(p.isFeatured),
        sortOrder: Number(p.sortOrder) || 99,
        stockMl,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    })
    .sort((a: StorefrontProduct, b: StorefrontProduct) => a.sortOrder - b.sortOrder);

  // When Admin/Staff reads live fragrances and notices stale public stockMl, sync it so unauthenticated visitors see accurate Out of Stock status too
  if (staleStockUpdates.length > 0) {
    void Promise.all(
      staleStockUpdates.map((u) =>
        prisma.storefrontProduct
          .update({
            where: { id: u.id },
            data: { stockMl: u.stockMl, updatedAt: nowIso },
          })
          .catch(() => {})
      )
    );
  }

  return includeUnavailable ? list : list.filter((p) => p.isAvailable);
}

// 1. GET /api/storefront/stream - Public SSE stream (non-PII updates only)
storefrontRouter.get('/stream', (_req: Request, res: Response) => {
  realtimeHub.addClient(res, 'public');
});

// 2. GET /api/storefront/config - Public website copy & appearance config
storefrontRouter.get('/config', async (_req: Request, res: Response) => {
  try {
    setNoCacheHeaders(res);
    const config = await getStoredWebsiteConfig();
    res.json({ success: true, data: config });
  } catch (err: any) {
    console.error('[Storefront Config Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load storefront configuration.' });
  }
});

// 3. GET /api/storefront/catalog - Public product catalog (NEVER includes wholesale cost or profit)
storefrontRouter.get('/catalog', async (_req: Request, res: Response) => {
  try {
    setNoCacheHeaders(res);
    const [config, products] = await Promise.all([
      getStoredWebsiteConfig(),
      getEnrichedProducts(false),
    ]);

    res.json({
      success: true,
      data: {
        config,
        products,
      },
    });
  } catch (err: any) {
    console.error('[Storefront Catalog Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load perfume collection.' });
  }
});

// 4. GET /api/storefront/products/:slug - Public single product detail
storefrontRouter.get('/products/:slug', async (req: Request, res: Response) => {
  try {
    setNoCacheHeaders(res);
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const products = await getEnrichedProducts(true);
    const matched = products.find((p) => p.slug.toLowerCase() === slug || p.id.toLowerCase() === slug);
    if (!matched) {
      return res.status(404).json({ success: false, message: 'Perfume not found.' });
    }
    res.json({ success: true, data: matched });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to load product.' });
  }
});

// 5. GET /api/storefront/admin/all - ADMIN ONLY: All products (including hidden) + config
storefrontRouter.get('/admin/all', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    setNoCacheHeaders(res);
    const [config, products, fragrances] = await Promise.all([
      getStoredWebsiteConfig(),
      getEnrichedProducts(true),
      prisma.fragrance.findMany({ orderBy: { name: 'asc' } }),
    ]);
    res.json({
      success: true,
      data: {
        config,
        products,
        fragrances: fragrances.map((f: any) => ({
          id: f.id,
          name: f.name,
          category: f.category,
          stockMl: Number(f.stockMl) || 0,
        })),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to load website editor data.' });
  }
});

// 6. PATCH /api/storefront/config - ADMIN ONLY: Update website banners, copy, theme, shipping
storefrontRouter.patch('/config', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    if (body.heroBannerUrl !== undefined && !isValidImageUrl(body.heroBannerUrl)) {
      return res.status(400).json({ success: false, message: 'Invalid hero banner image URL or file too large.' });
    }

    const current = await getStoredWebsiteConfig();
    const allowedFields: Array<keyof WebsiteConfig> = [
      'brandName',
      'announcementEnabled',
      'announcementText',
      'heroEyebrow',
      'heroHeadline',
      'heroSubheadline',
      'heroCtaText',
      'heroSecondaryCtaText',
      'heroBannerUrl',
      'heroFeaturedProductId',
      'collectionHeading',
      'collectionSubheading',
      'aboutHeading',
      'aboutStory',
      'aboutHighlightOneTitle',
      'aboutHighlightOneText',
      'aboutHighlightTwoTitle',
      'aboutHighlightTwoText',
      'aboutHighlightThreeTitle',
      'aboutHighlightThreeText',
      'contactHeading',
      'contactSubheading',
      'contactPhone',
      'contactEmail',
      'contactAddress',
      'contactHours',
      'instagramHandle',
      'shippingFeePkr',
      'freeShippingThresholdPkr',
      'giftWrapFeePkr',
      'codEnabled',
      'bankTransferEnabled',
      'bankTransferDetails',
      'accentColorHex',
      'defaultTheme',
    ];

    const updated: WebsiteConfig = { ...current };
    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        if (key === 'shippingFeePkr' || key === 'freeShippingThresholdPkr' || key === 'giftWrapFeePkr') {
          (updated as any)[key] = Math.max(0, Number(body[key]) || 0);
        } else if (key === 'announcementEnabled' || key === 'codEnabled' || key === 'bankTransferEnabled') {
          (updated as any)[key] = Boolean(body[key]);
        } else if (key === 'accentColorHex') {
          const hex = String(body[key]).trim();
          if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
            updated.accentColorHex = hex;
          }
        } else if (key === 'defaultTheme') {
          if (['system', 'dark', 'light'].includes(body[key])) {
            updated.defaultTheme = body[key];
          }
        } else {
          (updated as any)[key] = String(body[key]).slice(0, 2000);
        }
      }
    }
    updated.updatedAt = new Date().toISOString();

    await prisma.setting.upsert({
      where: { key: 'website_config' },
      update: { value: JSON.stringify(updated) },
      create: { key: 'website_config', value: JSON.stringify(updated) },
    });

    // Keep POS business contact details synchronized with Website CMS edits
    try {
      const bizRec = await prisma.setting.findUnique({ where: { key: 'business_settings' } });
      const bizCurrent = bizRec?.value ? { ...DEFAULT_BUSINESS_SETTINGS, ...JSON.parse(bizRec.value) } : { ...DEFAULT_BUSINESS_SETTINGS };
      const bizSynced = {
        ...bizCurrent,
        ...(body.contactPhone !== undefined ? { phone: updated.contactPhone } : {}),
        ...(body.contactEmail !== undefined ? { email: updated.contactEmail } : {}),
        ...(body.contactAddress !== undefined ? { address: updated.contactAddress } : {}),
      };
      await prisma.setting.upsert({
        where: { key: 'business_settings' },
        update: { value: JSON.stringify(bizSynced) },
        create: { key: 'business_settings', value: JSON.stringify(bizSynced) },
      });
    } catch {}

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: 'WEBSITE_CONFIG_UPDATED',
      entity: 'WEBSITE',
      newValue: { heroHeadline: updated.heroHeadline, accentColorHex: updated.accentColorHex },
      notes: `Website settings updated by Admin ${req.user!.email}.`,
      ipAddress: req.ip,
    });

    realtimeHub.broadcastPublic('website:updated', { config: updated });
    res.json({ success: true, data: updated });
  } catch (err: any) {
    console.error('[Website Config Update Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to save website settings.' });
  }
});

// 7. POST /api/storefront/products - ADMIN ONLY: Add a new perfume product to the website
storefrontRouter.post('/products', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }
    if (body.imageUrl !== undefined && !isValidImageUrl(body.imageUrl)) {
      return res.status(400).json({ success: false, message: 'Invalid image URL or image exceeds max allowed size (1.8MB).' });
    }

    const sizes = Array.isArray(body.sizes) && body.sizes.length > 0
      ? body.sizes.map((s: any) => ({
          ml: Math.max(1, Number(s.ml) || 18),
          label: `${Math.max(1, Number(s.ml) || 18)}ML`,
          price: Math.max(0, Number(s.price) || 0),
          isAvailable: s.isAvailable !== false,
        }))
      : [
          { ml: 18, label: '18ML', price: 699, isAvailable: true },
          { ml: 30, label: '30ML', price: 1299, isAvailable: true },
          { ml: 50, label: '50ML', price: 1999, isAvailable: true },
        ];

    const topNotes = Array.isArray(body.topNotes)
      ? body.topNotes.map((n: any) => String(n).trim()).filter(Boolean)
      : String(body.topNotes || '').split(',').map((n) => n.trim()).filter(Boolean);

    const baseNotes = Array.isArray(body.baseNotes)
      ? body.baseNotes.map((n: any) => String(n).trim()).filter(Boolean)
      : String(body.baseNotes || '').split(',').map((n) => n.trim()).filter(Boolean);

    const slug = slugify(body.slug || name);
    let fragranceId = String(body.fragranceId || '').trim();

    // Auto-create linked POS oil stock record if none selected
    if (!fragranceId) {
      const avgPricePerMl = sizes[0] ? Math.round(sizes[0].price / sizes[0].ml) : 38;
      const newFrag = await prisma.fragrance.create({
        data: {
          name,
          category: String(body.category || 'Unisex Perfume'),
          description: String(body.description || '').trim() || null,
          costPerMl: Math.max(5, Math.round(avgPricePerMl * 0.4)),
          pricePerMl: avgPricePerMl,
          stockMl: Number(body.initialStockMl) || 1000,
          minStockAlertMl: 250,
          isActive: true,
          topNotes,
          baseNotes,
          sku: `ZYR-${slug.slice(0, 4).toUpperCase()}`,
        },
      });
      fragranceId = newFrag.id;
    }

    const existingAll = await prisma.storefrontProduct.findMany();
    const nextOrder = existingAll.length + 1;

    const productDoc = {
      id: `prod-${slug}-${Date.now().toString(36).slice(-4)}`,
      slug,
      fragranceId,
      name,
      category: String(body.category || 'Unisex Perfume').trim(),
      collectionType: ['signature', 'men', 'women', 'unisex'].includes(body.collectionType)
        ? body.collectionType
        : 'unisex',
      badge: body.badge ? String(body.badge).trim() : null,
      description: String(body.description || '').trim(),
      topNotes,
      baseNotes,
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
      bottleAccentHex: /^#[0-9a-fA-F]{6}$/.test(String(body.bottleAccentHex || '')) ? body.bottleAccentHex : '#C9A86A',
      liquidColorHex: /^#[0-9a-fA-F]{6}$/.test(String(body.liquidColorHex || '')) ? body.liquidColorHex : '#C47D27',
      capFinish: ['gold', 'obsidian', 'silver', 'ivory', 'bronze'].includes(body.capFinish) ? body.capFinish : 'gold',
      sizes,
      isAvailable: body.isAvailable !== false,
      isFeatured: Boolean(body.isFeatured),
      sortOrder: Number(body.sortOrder) || nextOrder,
    };

    const created = await prisma.storefrontProduct.create({ data: productDoc });
    await syncStorefrontStockForFragrances([fragranceId]);

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: 'STOREFRONT_PRODUCT_CREATED',
      entity: 'STOREFRONT_PRODUCT',
      entityId: created.id,
      newValue: { name: created.name, sizes: created.sizes },
      notes: `Website perfume '${created.name}' created by Admin ${req.user!.email}.`,
      ipAddress: req.ip,
    });

    const refreshed = await getEnrichedProducts(false);
    realtimeHub.broadcastPublic('catalog:updated', { products: refreshed });

    res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    console.error('[Storefront Create Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to create perfume product.' });
  }
});

// 8. PATCH /api/storefront/products/:id - ADMIN ONLY: Edit product name, prices, notes, image, availability
storefrontRouter.patch('/products/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    const existing = await prisma.storefrontProduct.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (body.imageUrl !== undefined && !isValidImageUrl(body.imageUrl)) {
      return res.status(400).json({ success: false, message: 'Invalid image URL or image exceeds max allowed size (1.8MB).' });
    }

    const patch: Record<string, any> = {};
    if (body.name !== undefined && String(body.name).trim()) {
      patch.name = String(body.name).trim();
    }
    if (body.slug !== undefined && String(body.slug).trim()) {
      patch.slug = slugify(body.slug);
    }
    if (body.category !== undefined) patch.category = String(body.category).trim();
    if (body.collectionType !== undefined && ['signature', 'men', 'women', 'unisex'].includes(body.collectionType)) {
      patch.collectionType = body.collectionType;
    }
    if (body.badge !== undefined) patch.badge = body.badge ? String(body.badge).trim() : null;
    if (body.description !== undefined) patch.description = String(body.description).trim();
    if (body.topNotes !== undefined) {
      patch.topNotes = Array.isArray(body.topNotes)
        ? body.topNotes.map((n: any) => String(n).trim()).filter(Boolean)
        : String(body.topNotes).split(',').map((n) => n.trim()).filter(Boolean);
    }
    if (body.baseNotes !== undefined) {
      patch.baseNotes = Array.isArray(body.baseNotes)
        ? body.baseNotes.map((n: any) => String(n).trim()).filter(Boolean)
        : String(body.baseNotes).split(',').map((n) => n.trim()).filter(Boolean);
    }
    if (body.imageUrl !== undefined) patch.imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
    if (body.bottleAccentHex !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.bottleAccentHex))) {
      patch.bottleAccentHex = body.bottleAccentHex;
    }
    if (body.liquidColorHex !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.liquidColorHex))) {
      patch.liquidColorHex = body.liquidColorHex;
    }
    if (body.capFinish !== undefined && ['gold', 'obsidian', 'silver', 'ivory', 'bronze'].includes(body.capFinish)) {
      patch.capFinish = body.capFinish;
    }
    if (body.sizes !== undefined && Array.isArray(body.sizes)) {
      patch.sizes = body.sizes.map((s: any) => ({
        ml: Math.max(1, Number(s.ml) || 18),
        label: `${Math.max(1, Number(s.ml) || 18)}ML`,
        price: Math.max(0, Number(s.price) || 0),
        isAvailable: s.isAvailable !== false,
      }));
    }
    if (body.isAvailable !== undefined) patch.isAvailable = Boolean(body.isAvailable);
    if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);
    if (body.sortOrder !== undefined) patch.sortOrder = Number(body.sortOrder) || existing.sortOrder;
    if (body.fragranceId !== undefined && String(body.fragranceId).trim()) {
      patch.fragranceId = String(body.fragranceId).trim();
    }

    const updated = await prisma.storefrontProduct.update({ where: { id }, data: patch });
    if (updated.fragranceId) {
      await syncStorefrontStockForFragrances([String(updated.fragranceId)]);
    }

    // Keep linked POS fragrance name/notes synchronized if edited
    if (updated.fragranceId && (patch.name || patch.topNotes || patch.baseNotes)) {
      try {
        await prisma.fragrance.update({
          where: { id: updated.fragranceId },
          data: {
            ...(patch.name ? { name: patch.name } : {}),
            ...(patch.topNotes ? { topNotes: patch.topNotes } : {}),
            ...(patch.baseNotes ? { baseNotes: patch.baseNotes } : {}),
          },
        });
      } catch {}
    }

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: 'STOREFRONT_PRODUCT_UPDATED',
      entity: 'STOREFRONT_PRODUCT',
      entityId: id,
      previousValue: { name: existing.name, isAvailable: existing.isAvailable },
      newValue: { name: updated.name, isAvailable: updated.isAvailable, sizes: updated.sizes },
      notes: `Website perfume '${updated.name}' updated by Admin ${req.user!.email}.`,
      ipAddress: req.ip,
    });

    const refreshed = await getEnrichedProducts(false);
    realtimeHub.broadcastPublic('catalog:updated', { products: refreshed });

    res.json({ success: true, data: updated });
  } catch (err: any) {
    console.error('[Storefront Update Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to update perfume product.' });
  }
});

// 9. DELETE /api/storefront/products/:id - ADMIN ONLY: Delete product from website
storefrontRouter.delete('/products/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.storefrontProduct.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    await prisma.storefrontProduct.delete({ where: { id } });
    await prisma.setting.upsert({
      where: { key: 'official_storefront_seeded' },
      update: { value: 'true' },
      create: { key: 'official_storefront_seeded', value: 'true' },
    });

    await recordAuditLog({
      userId: req.user!.id,
      username: req.user!.email,
      action: 'STOREFRONT_PRODUCT_DELETED',
      entity: 'STOREFRONT_PRODUCT',
      entityId: id,
      previousValue: { name: existing.name },
      notes: `Website perfume '${existing.name}' removed by Admin ${req.user!.email}.`,
      ipAddress: req.ip,
    });

    const refreshed = await getEnrichedProducts(false);
    realtimeHub.broadcastPublic('catalog:updated', { products: refreshed });

    res.json({ success: true, message: 'Product removed from storefront.' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to remove product.' });
  }
});
