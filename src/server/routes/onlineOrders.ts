import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import {
  authenticateUser,
  optionalAuthenticateUser,
  requireStaffOrAdmin,
  recordAuditLog,
} from '../middleware/auth';
import { createDistributedRateLimiter } from '../middleware/rateLimit';
import { realtimeHub } from '../realtimeHub';
import { syncStorefrontStockForFragrances } from '../utils/syncStorefrontStock';
import { DEFAULT_WEBSITE_CONFIG } from '../../data/officialCatalog';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS, resolveMixRatios } from '../../data/initialData';
import { LiquidStockState, MlMixFormula } from '../../types/pos';
import { OnlineOrderStatus } from '../../types/storefront';
import {
  isValidEmail,
  isValidPhone,
  normalizePkPhone,
  phonesMatchExact,
  sanitizeMultilineText,
  sanitizePositiveInt,
  sanitizeText,
} from '../utils/validation';

export const onlineOrdersRouter = Router();

const checkoutRateLimiter = createDistributedRateLimiter({
  bucket: 'checkout',
  windowMs: 10 * 60 * 1000,
  maxRequests: 12,
  message: 'Too many order submissions from this network. Please wait a few minutes before placing another order.',
});

const trackRateLimiter = createDistributedRateLimiter({
  bucket: 'track-order',
  windowMs: 10 * 60 * 1000,
  maxRequests: 25,
  message: 'Too many order tracking requests. Please wait a few minutes before trying again.',
});

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

async function getNextWebOrderNumber(): Promise<string> {
  const existingOrders = (await prisma.onlineOrder.findMany()) || [];
  let maxNum = 0;
  for (const o of existingOrders) {
    if (o.orderNumber && o.orderNumber.startsWith('WEB-')) {
      const num = parseInt(o.orderNumber.replace('WEB-', ''), 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `WEB-${String(maxNum + 1).padStart(6, '0')}`;
}

// 1. GET /api/online-orders/stream - Authenticated Staff/Admin SSE stream (via fetch with Bearer token)
onlineOrdersRouter.get(
  '/stream',
  authenticateUser,
  requireStaffOrAdmin,
  (req: Request, res: Response) => {
    realtimeHub.addClient(res, 'staff', req.user?.id);
  }
);

// 2. GET /api/online-orders/my-orders - Authenticated CUSTOMER private orders ONLY
onlineOrdersRouter.get('/my-orders', authenticateUser, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const email = (req.user!.email || '').toLowerCase();
    const allOrders = await prisma.onlineOrder.findMany({ orderBy: { createdAt: 'desc' } });
    const mine = allOrders.filter(
      (o: any) =>
        o.customerUserId === uid ||
        (email && o.customerEmail && String(o.customerEmail).toLowerCase() === email)
    );
    res.json({ success: true, data: mine });
  } catch (err: any) {
    console.error('[My Orders Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load your orders.' });
  }
});

// 3. POST /api/online-orders - Public checkout placement (server-authoritative pricing, gift wrap, discount, stock check)
onlineOrdersRouter.post(
  '/',
  checkoutRateLimiter,
  optionalAuthenticateUser,
  async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const customerName = sanitizeText(body.customerName, 120);
      const customerPhoneRaw = sanitizeText(body.customerPhone, 40);
      const customerEmailRaw = sanitizeText(body.customerEmail, 160).toLowerCase();
      const shippingAddress = sanitizeMultilineText(body.shippingAddress, 400);
      const city = sanitizeText(body.city || '', 80);
      const postalCode = sanitizeText(body.postalCode || '', 20);
      const notes = sanitizeMultilineText(body.notes || '', 500);
      const idempotencyKey = sanitizeText(body.idempotencyKey || '', 128);
      const isGift = Boolean(body.isGift);
      const giftMessage = isGift ? sanitizeMultilineText(body.giftMessage || '', 300) : '';
      const rawDiscountCode = sanitizeText(body.discountCode || '', 40).toUpperCase();
      const items = body.items;

      if (!customerName || customerName.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Please enter your full name (at least 2 characters).',
        });
      }

      if (!isValidPhone(customerPhoneRaw)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid Pakistani or international mobile number (e.g. 0300 1234567).',
        });
      }

      if (customerEmailRaw && !isValidEmail(customerEmailRaw)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid email address or leave it blank.',
        });
      }

      if (!shippingAddress || shippingAddress.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Please provide your complete street and house delivery address.',
        });
      }

      if (!city || city.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Please enter your delivery city.',
        });
      }

      if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
        return res.status(400).json({
          success: false,
          message: 'Your shopping bag must contain between 1 and 25 line items.',
        });
      }

      // Duplicate order guard via idempotencyKey
      if (idempotencyKey.length > 6) {
        const existingByKey = await prisma.onlineOrder.findFirst({
          where: { idempotencyKey },
        });
        if (existingByKey) {
          return res.status(200).json({
            success: true,
            duplicate: true,
            message: 'Order already received.',
            data: existingByKey,
          });
        }
      }

      const method: 'COD' | 'BANK_TRANSFER' =
        body.paymentMethod === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'COD';
      const rawTransactionId = sanitizeText(body.transactionId || body.paymentProof || '', 80);

      if (method === 'BANK_TRANSFER' && rawTransactionId.length < 4) {
        return res.status(400).json({
          success: false,
          message: 'Please enter your Easypaisa / Bank Transaction ID (TID) proof (at least 4 characters).',
        });
      }

      // Load authoritative website config for shipping fee & optional gift wrapping fee
      let shippingFeeCfg = DEFAULT_WEBSITE_CONFIG.shippingFeePkr;
      let freeShippingThreshold = DEFAULT_WEBSITE_CONFIG.freeShippingThresholdPkr;
      let giftWrapFeeCfg = (DEFAULT_WEBSITE_CONFIG as any).giftWrapFeePkr ?? 0;

      const cfgRec = await prisma.setting.findUnique({ where: { key: 'website_config' } });
      if (cfgRec?.value) {
        try {
          const parsed = JSON.parse(cfgRec.value);
          if (typeof parsed.shippingFeePkr === 'number') shippingFeeCfg = Math.max(0, parsed.shippingFeePkr);
          if (typeof parsed.freeShippingThresholdPkr === 'number') {
            freeShippingThreshold = Math.max(0, parsed.freeShippingThresholdPkr);
          }
          if (typeof parsed.giftWrapFeePkr === 'number') {
            giftWrapFeeCfg = Math.max(0, parsed.giftWrapFeePkr);
          }
        } catch {}
      }

      // Verify catalog, oil stock, & base liquid stock exclusively on server
      const [allProducts, allFragrances, formulasRec, liquidRec] = await Promise.all([
        prisma.storefrontProduct.findMany(),
        prisma.fragrance.findMany(),
        prisma.setting.findUnique({ where: { key: 'ml_mix_formulas' } }),
        prisma.setting.findUnique({ where: { key: 'liquid_stock' } }),
      ]);

      let mixFormulas: MlMixFormula[] = DEFAULT_ML_MIX_FORMULAS;
      if (formulasRec?.value) {
        try {
          const parsed = JSON.parse(formulasRec.value);
          if (Array.isArray(parsed) && parsed.length > 0) mixFormulas = parsed;
        } catch {}
      }

      let liquidStock: LiquidStockState = { ...DEFAULT_LIQUID_STOCK };
      if (liquidRec?.value) {
        try {
          const parsed = JSON.parse(liquidRec.value);
          liquidStock = {
            ...DEFAULT_LIQUID_STOCK,
            ...parsed,
            stockMl: Math.max(0, Number(parsed?.stockMl ?? DEFAULT_LIQUID_STOCK.stockMl) || 0),
          };
        } catch {}
      }

      const productMap = new Map<string, any>();
      for (const p of allProducts) productMap.set(p.id, p);
      const fragranceMap = new Map<string, any>();
      for (const f of allFragrances) fragranceMap.set(f.id, f);

      const mlDemand = new Map<string, number>();
      let totalLiquidDemandMl = 0;
      const preparedItems: any[] = [];
      let subtotal = 0;

      for (const rawItem of items) {
        if (!rawItem || typeof rawItem !== 'object') {
          return res.status(400).json({ success: false, message: 'Invalid cart item payload.' });
        }

        const qty = sanitizePositiveInt(rawItem.quantity, 1, 25);
        const mlSize = sanitizePositiveInt(rawItem.mlSize, 1, 1000);
        if (!qty || !mlSize) {
          return res.status(400).json({
            success: false,
            message: 'Each item must have a valid size and quantity (1–25).',
          });
        }

        const productId = sanitizeText(rawItem.productId || '', 80);
        const product = productId ? productMap.get(productId) : null;
        if (!product) {
          return res.status(400).json({
            success: false,
            message: 'One of the perfumes in your bag is no longer in our catalog.',
          });
        }

        if (product.isAvailable === false) {
          return res.status(400).json({
            success: false,
            message: `${product.name} is currently unavailable.`,
          });
        }

        const matchedSize = (product.sizes || []).find((s: any) => Number(s.ml) === mlSize);
        if (!matchedSize || matchedSize.isAvailable === false) {
          return res.status(400).json({
            success: false,
            message: `${product.name} (${mlSize}ML) is currently unavailable.`,
          });
        }

        const authoritativePrice = roundMoney(Number(matchedSize.price));
        if (!Number.isFinite(authoritativePrice) || authoritativePrice <= 0) {
          return res.status(400).json({
            success: false,
            message: `Invalid pricing for ${product.name} (${mlSize}ML).`,
          });
        }

        const ratios = resolveMixRatios(mlSize, mixFormulas);
        const oilNeeded = roundMoney(ratios.oilMl * qty);
        const liquidNeeded = roundMoney(ratios.liquidMl * qty);
        totalLiquidDemandMl = roundMoney(totalLiquidDemandMl + liquidNeeded);

        const fragranceId = product.fragranceId;
        const fragRecord = fragranceId ? fragranceMap.get(fragranceId) : null;
        if (fragRecord) {
          const nextDemand = roundMoney((mlDemand.get(fragRecord.id) || 0) + oilNeeded);
          mlDemand.set(fragRecord.id, nextDemand);
        }

        const lineSubtotal = roundMoney(authoritativePrice * qty);
        subtotal = roundMoney(subtotal + lineSubtotal);

        preparedItems.push({
          id: generateId('item'),
          productId: product.id,
          fragranceId: fragranceId || '',
          fragranceName: product.name,
          mlSize,
          quantity: qty,
          unitPrice: authoritativePrice,
          subtotal: lineSubtotal,
          imageUrl: product.imageUrl || null,
          oilDeductedMl: oilNeeded,
          liquidDeductedMl: liquidNeeded,
        });
      }

      // Check sufficient oil stock & base liquid stock BEFORE committing order
      for (const [fragId, neededMl] of mlDemand.entries()) {
        const frag = fragranceMap.get(fragId);
        const availableMl = Number(frag?.stockMl) || 0;
        if (availableMl < neededMl) {
          return res.status(409).json({
            success: false,
            code: 'INSUFFICIENT_STOCK',
            message: `Insufficient stock for ${frag?.name || 'selected fragrance'}. Please try a smaller size or lower quantity.`,
          });
        }
      }

      if (totalLiquidDemandMl > 0 && Number(liquidStock.stockMl) < totalLiquidDemandMl) {
        return res.status(409).json({
          success: false,
          code: 'INSUFFICIENT_STOCK',
          message: 'Bottling base stock is temporarily low for this quantity. Please reduce quantity or contact boutique support.',
        });
      }

      // Server-side discount code verification
      let discountAmount = 0;
      let appliedDiscountRecord: any = null;
      if (rawDiscountCode) {
        const allDiscounts = (await prisma.discountCode.findMany({ where: { isActive: true } })) || [];
        const matchedCode = allDiscounts.find(
          (d: any) => String(d.code || '').toUpperCase().trim() === rawDiscountCode
        );
        if (!matchedCode || matchedCode.isActive === false) {
          return res.status(400).json({
            success: false,
            message: `Discount code "${rawDiscountCode}" is invalid or inactive.`,
          });
        }
        if (matchedCode.expiresAt && new Date(matchedCode.expiresAt).getTime() < Date.now()) {
          return res.status(400).json({
            success: false,
            message: `Discount code "${rawDiscountCode}" has expired.`,
          });
        }
        if (
          matchedCode.maxUses !== null &&
          matchedCode.maxUses !== undefined &&
          Number(matchedCode.maxUses) > 0 &&
          Number(matchedCode.usedCount || 0) >= Number(matchedCode.maxUses)
        ) {
          return res.status(400).json({
            success: false,
            message: `Discount code "${rawDiscountCode}" has reached its usage limit.`,
          });
        }
        const minOrder = Number(matchedCode.minOrderPkr) || 0;
        if (subtotal < minOrder) {
          return res.status(400).json({
            success: false,
            message: `Discount code "${rawDiscountCode}" requires a minimum subtotal of Rs. ${minOrder.toLocaleString()}.`,
          });
        }

        if (matchedCode.type === 'percent') {
          const pct = Math.min(100, Math.max(0, Number(matchedCode.value) || 0));
          discountAmount = roundMoney((subtotal * pct) / 100);
        } else {
          discountAmount = roundMoney(Math.min(subtotal, Math.max(0, Number(matchedCode.value) || 0)));
        }
        appliedDiscountRecord = matchedCode;
      }

      const discountedSubtotal = Math.max(0, roundMoney(subtotal - discountAmount));
      const giftWrapFee = isGift ? roundMoney(Number(giftWrapFeeCfg) || 0) : 0;
      const shippingFee =
        freeShippingThreshold > 0 && discountedSubtotal >= freeShippingThreshold ? 0 : shippingFeeCfg;
      const grandTotal = roundMoney(discountedSubtotal + giftWrapFee + shippingFee);
      const orderNumber = await getNextWebOrderNumber();
      const now = new Date().toISOString();

      const orderDoc = {
        id: generateId('order'),
        orderNumber,
        idempotencyKey: idempotencyKey || null,
        customerUserId: req.user?.id || null,
        customerName,
        customerPhone: customerPhoneRaw,
        normalizedPhone: normalizePkPhone(customerPhoneRaw),
        customerEmail: customerEmailRaw || null,
        shippingAddress,
        city,
        postalCode: postalCode || null,
        status: 'Pending' as OnlineOrderStatus,
        paymentMethod: method,
        transactionId: method === 'BANK_TRANSFER' ? rawTransactionId : null,
        items: preparedItems,
        subtotal,
        discountCode: appliedDiscountRecord ? appliedDiscountRecord.code : null,
        discountAmount,
        isGift,
        giftMessage: giftMessage || null,
        giftWrapFee,
        shippingFee,
        grandTotal,
        notes: notes || null,
        source: 'online_store' as const,
        inventoryDeducted: true,
        inventoryRestored: false,
        liquidDeductedMl: totalLiquidDemandMl,
        statusHistory: [
          {
            status: 'Pending' as OnlineOrderStatus,
            updatedBy: 'Online Storefront',
            at: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      // Deduct oil & base liquid stock & record movements
      for (const [fragId, neededMl] of mlDemand.entries()) {
        const frag = fragranceMap.get(fragId);
        if (!frag) continue;
        const prevStock = Number(frag.stockMl) || 0;
        const newStock = roundMoney(Math.max(0, prevStock - neededMl));

        await prisma.fragrance.update({
          where: { id: fragId },
          data: { stockMl: newStock },
        });

        await prisma.inventoryTransaction.create({
          data: {
            itemType: 'fragrance',
            itemId: fragId,
            itemName: frag.name,
            movementType: 'sale',
            quantityChange: -neededMl,
            previousStock: prevStock,
            newStock,
            unit: 'ML',
            invoiceNumber: orderNumber,
            performedBy: 'Online Store',
            notes: `Online Order ${orderNumber} placed by ${orderDoc.customerName} (-${neededMl} ML oil)`,
          },
        });
      }

      if (totalLiquidDemandMl > 0) {
        const prevLiquidStock = Number(liquidStock.stockMl) || 0;
        const newLiquidStock = roundMoney(Math.max(0, prevLiquidStock - totalLiquidDemandMl));
        const updatedLiquid: LiquidStockState = {
          ...liquidStock,
          stockMl: newLiquidStock,
          updatedAt: now,
        };
        await prisma.setting.upsert({
          where: { key: 'liquid_stock' },
          update: { value: JSON.stringify(updatedLiquid) },
          create: { key: 'liquid_stock', value: JSON.stringify(updatedLiquid) },
        });
        await prisma.inventoryTransaction.create({
          data: {
            itemType: 'liquid',
            itemId: liquidStock.id,
            itemName: liquidStock.name,
            movementType: 'sale',
            quantityChange: -totalLiquidDemandMl,
            previousStock: prevLiquidStock,
            newStock: newLiquidStock,
            unit: 'ML',
            invoiceNumber: orderNumber,
            performedBy: 'Online Store',
            notes: `Online Order ${orderNumber} base liquid blend (-${totalLiquidDemandMl} ML)`,
          },
        });
      }

      if (appliedDiscountRecord) {
        await prisma.discountCode.update({
          where: { id: appliedDiscountRecord.id },
          data: { usedCount: (Number(appliedDiscountRecord.usedCount) || 0) + 1 },
        });
      }

      const created = await prisma.onlineOrder.create({ data: orderDoc });

      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'online-customer',
        action: 'ONLINE_ORDER_PLACED',
        entity: 'ONLINE_ORDER',
        entityId: created.id,
        newValue: {
          orderNumber: created.orderNumber,
          grandTotal: created.grandTotal,
          paymentMethod: method,
          transactionId: created.transactionId || null,
          discountCode: created.discountCode,
          isGift: created.isGift,
          itemsCount: created.items.length,
        },
        notes: `Online Order #${created.orderNumber} placed by ${created.customerName} (${method}${created.transactionId ? ` · TID: ${created.transactionId}` : ''} Rs. ${created.grandTotal}).`,
        ipAddress: req.ip,
      });

      const updatedFragIds = Array.from(mlDemand.keys());
      await syncStorefrontStockForFragrances(updatedFragIds);

      realtimeHub.broadcastStaff('order:created', { order: created });
      realtimeHub.broadcastPublic('inventory:updated', {
        updatedFragranceIds: updatedFragIds,
      });

      // Return clean order object without internal mix formula fields
      const { liquidDeductedMl: _omitLiquid, ...publicOrder } = created as any;
      res.status(201).json({
        success: true,
        message: 'Your ZYROG order has been placed successfully.',
        data: {
          ...publicOrder,
          items: (publicOrder.items || []).map(({ oilDeductedMl: _o, liquidDeductedMl: _l, ...it }: any) => it),
        },
      });
    } catch (error: any) {
      console.error('Error placing online order:', error);
      res.status(500).json({ success: false, message: 'Failed to place online order.' });
    }
  }
);

// 4. GET /api/online-orders/track/:orderNumber - Strict orderNumber + full phone match required (except Staff/Admin/Owner)
onlineOrdersRouter.get(
  '/track/:orderNumber',
  trackRateLimiter,
  optionalAuthenticateUser,
  async (req: Request, res: Response) => {
    try {
      const rawOrderNumber = sanitizeText(req.params.orderNumber, 40).toUpperCase();
      const orderNumber = rawOrderNumber.replace(/\s+/g, '');
      const phoneQuery = sanitizeText(req.query.phone, 40);

      const isStaffOrAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'STAFF';

      if (!orderNumber) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      // Non-staff / public requests MUST supply a full valid phone number before revealing any order
      if (!isStaffOrAdmin && !phoneQuery && !req.user?.id) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      const shortNumMatch = orderNumber.match(/^(?:WEB-?)?(\d{1,6})$/);
      const paddedOrderNumber = shortNumMatch ? `WEB-${shortNumMatch[1].padStart(6, '0')}` : orderNumber;

      const orders = await prisma.onlineOrder.findMany();
      const matched = orders.find((o: any) => {
        const stored = String(o.orderNumber || '').toUpperCase().replace(/\s+/g, '');
        return stored === orderNumber || stored === paddedOrderNumber;
      });

      if (!matched) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      const isOrderOwner = Boolean(
        req.user?.id && matched.customerUserId && req.user.id === matched.customerUserId
      );

      // Verify full normalized phone unless caller is Staff/Admin or signed-in owner (if owner omitted phone, still allow; if phone given, verify match)
      const phoneMatches = phonesMatchExact(phoneQuery, matched.customerPhone);
      if (!isStaffOrAdmin && !(isOrderOwner && !phoneQuery) && !phoneMatches) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      res.json({
        success: true,
        data: {
          orderNumber: matched.orderNumber,
          status: matched.status,
          customerName: matched.customerName,
          customerPhone: matched.customerPhone,
          city: matched.city,
          shippingAddress: matched.shippingAddress,
          grandTotal: matched.grandTotal,
          subtotal: matched.subtotal,
          discountCode: matched.discountCode || null,
          discountAmount: Number(matched.discountAmount) || 0,
          isGift: Boolean(matched.isGift),
          giftMessage: matched.giftMessage || null,
          giftWrapFee: Number(matched.giftWrapFee) || 0,
          shippingFee: matched.shippingFee,
          paymentMethod: matched.paymentMethod,
          transactionId: matched.transactionId || null,
          itemsCount: matched.items?.length || 0,
          items: (matched.items || []).map((i: any) => ({
            fragranceName: i.fragranceName,
            mlSize: i.mlSize,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            subtotal: i.subtotal,
          })),
          statusHistory: matched.statusHistory || [],
          createdAt: matched.createdAt,
          updatedAt: matched.updatedAt,
        },
      });
    } catch (error: any) {
      console.error('Error tracking online order:', error);
      res.status(500).json({ success: false, message: 'Failed to track order.' });
    }
  }
);

// 5. GET /api/online-orders - Authenticated Staff/Admin order queue
onlineOrdersRouter.get(
  '/',
  authenticateUser,
  requireStaffOrAdmin,
  async (req: Request, res: Response) => {
    try {
      const status = req.query.status as string | undefined;
      const orders = await prisma.onlineOrder.findMany({ orderBy: { createdAt: 'desc' } });
      const filtered = status && status !== 'All' ? orders.filter((o: any) => o.status === status) : orders;
      res.json({ success: true, data: filtered });
    } catch (error: any) {
      console.error('Error fetching online orders:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch online orders.' });
    }
  }
);

// 6. PATCH /api/online-orders/:id/status - Staff/Admin status updates (restores stock once on Cancel)
onlineOrdersRouter.patch(
  '/:id/status',
  authenticateUser,
  requireStaffOrAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status } = req.body || {};

      const validStatuses: OnlineOrderStatus[] = [
        'Pending',
        'Confirmed',
        'Preparing',
        'Ready',
        'Shipped',
        'Delivered',
        'Cancelled',
      ];

      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        });
      }

      const existing = await prisma.onlineOrder.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      const now = new Date().toISOString();
      const history = Array.isArray(existing.statusHistory) ? [...existing.statusHistory] : [];
      history.push({
        status,
        updatedBy: req.user?.fullName || req.user?.email || 'Staff',
        at: now,
      });

      let inventoryRestored = Boolean(existing.inventoryRestored);

      // Restore deducted oil & base liquid stock automatically (once) when an order is cancelled
      if (status === 'Cancelled' && existing.inventoryDeducted && !inventoryRestored) {
        const [formulasRec, liquidRec] = await Promise.all([
          prisma.setting.findUnique({ where: { key: 'ml_mix_formulas' } }),
          prisma.setting.findUnique({ where: { key: 'liquid_stock' } }),
        ]);
        let mixFormulas: MlMixFormula[] = DEFAULT_ML_MIX_FORMULAS;
        if (formulasRec?.value) {
          try {
            const parsed = JSON.parse(formulasRec.value);
            if (Array.isArray(parsed) && parsed.length > 0) mixFormulas = parsed;
          } catch {}
        }

        let restoreLiquidMl = 0;
        const restoredFragIds: string[] = [];

        for (const it of existing.items || []) {
          const qty = Number(it.quantity) || 1;
          const ratios = resolveMixRatios(Number(it.mlSize) || 0, mixFormulas);
          const oilRestore =
            it.oilDeductedMl !== undefined
              ? Number(it.oilDeductedMl)
              : roundMoney(ratios.oilMl * qty);
          const liquidPart =
            it.liquidDeductedMl !== undefined
              ? Number(it.liquidDeductedMl)
              : roundMoney(ratios.liquidMl * qty);
          restoreLiquidMl = roundMoney(restoreLiquidMl + liquidPart);

          if (!it.fragranceId || oilRestore <= 0) continue;
          const frag = await prisma.fragrance.findUnique({ where: { id: it.fragranceId } });
          if (!frag) continue;
          const prevStock = Number(frag.stockMl) || 0;
          const newStock = roundMoney(prevStock + oilRestore);

          await prisma.fragrance.update({
            where: { id: frag.id },
            data: { stockMl: newStock },
          });
          restoredFragIds.push(frag.id);
          await prisma.inventoryTransaction.create({
            data: {
              itemType: 'fragrance',
              itemId: frag.id,
              itemName: frag.name,
              movementType: 'Return',
              quantityChange: oilRestore,
              previousStock: prevStock,
              newStock,
              unit: 'ML',
              invoiceNumber: existing.orderNumber,
              performedBy: `${req.user?.fullName || req.user?.email} (${req.user?.role})`,
              notes: `Oil stock restored from cancelled online order ${existing.orderNumber}`,
            },
          });
        }

        const totalLiquidRestore =
          Number(existing.liquidDeductedMl) > 0 ? Number(existing.liquidDeductedMl) : restoreLiquidMl;
        if (totalLiquidRestore > 0) {
          let liquidStock: LiquidStockState = { ...DEFAULT_LIQUID_STOCK };
          if (liquidRec?.value) {
            try {
              liquidStock = { ...DEFAULT_LIQUID_STOCK, ...JSON.parse(liquidRec.value) };
            } catch {}
          }
          const prevLiquid = Number(liquidStock.stockMl) || 0;
          const newLiquid = roundMoney(prevLiquid + totalLiquidRestore);
          await prisma.setting.upsert({
            where: { key: 'liquid_stock' },
            update: { value: JSON.stringify({ ...liquidStock, stockMl: newLiquid, updatedAt: now }) },
            create: {
              key: 'liquid_stock',
              value: JSON.stringify({ ...liquidStock, stockMl: newLiquid, updatedAt: now }),
            },
          });
          await prisma.inventoryTransaction.create({
            data: {
              itemType: 'liquid',
              itemId: liquidStock.id,
              itemName: liquidStock.name,
              movementType: 'Return',
              quantityChange: totalLiquidRestore,
              previousStock: prevLiquid,
              newStock: newLiquid,
              unit: 'ML',
              invoiceNumber: existing.orderNumber,
              performedBy: `${req.user?.fullName || req.user?.email} (${req.user?.role})`,
              notes: `Base liquid restored from cancelled online order ${existing.orderNumber}`,
            },
          });
        }

        if (restoredFragIds.length > 0) {
          await syncStorefrontStockForFragrances(restoredFragIds);
          realtimeHub.broadcastPublic('inventory:updated', { updatedFragranceIds: restoredFragIds });
        }
        inventoryRestored = true;
      }

      const updated = await prisma.onlineOrder.update({
        where: { id },
        data: {
          status,
          statusHistory: history,
          inventoryRestored,
          updatedAt: now,
        },
      });

      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'staff',
        action: 'ONLINE_ORDER_STATUS_CHANGED',
        entity: 'ONLINE_ORDER',
        entityId: id,
        previousValue: { status: existing.status },
        newValue: { status },
        notes: `Order ${existing.orderNumber} status updated from '${existing.status}' to '${status}'.`,
        ipAddress: req.ip,
      });

      realtimeHub.broadcastStaff('order:updated', { order: updated });
      realtimeHub.broadcastPublic('order:status', {
        orderNumber: updated.orderNumber,
        status: updated.status,
        updatedAt: updated.updatedAt,
      });

      res.json({ success: true, data: updated });
    } catch (error: any) {
      console.error('Error updating online order status:', error);
      res.status(500).json({ success: false, message: 'Failed to update order status.' });
    }
  }
);
