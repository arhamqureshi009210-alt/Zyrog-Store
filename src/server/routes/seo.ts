import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { OFFICIAL_ZYROG_PRODUCTS } from '../../data/officialCatalog';

export const seoRouter = Router();

function getBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const forwardedHeader = req.headers['forwarded'];
  if (typeof forwardedHeader === 'string' && forwardedHeader.includes('host=')) {
    const protoMatch = forwardedHeader.match(/proto=([a-z]+)/i);
    const hostMatch = forwardedHeader.match(/host=([^;,\s]+)/i);
    if (hostMatch?.[1]) {
      return `${protoMatch?.[1] || 'https'}://${hostMatch[1]}`.replace(/\/+$/, '');
    }
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
  const hostHeader = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Google Search Console HTML Verification File
seoRouter.get('/google8ef14d7c051bc8cb.html', (_req: Request, res: Response) => {
  res
    .status(200)
    .type('text/html; charset=utf-8')
    .setHeader('Cache-Control', 'public, max-age=3600')
    .send('google-site-verification: google8ef14d7c051bc8cb.html');
});

// robots.txt for Google & search crawlers
seoRouter.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = getBaseUrl(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /pos',
    'Disallow: /admin',
    'Disallow: /login',
    'Disallow: /account',
    'Disallow: /checkout',
    'Disallow: /cart',
    'Disallow: /sale/',
    'Disallow: /api/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    `Sitemap: ${baseUrl}/sitemaps.xml`,
  ].join('\n');

  res.status(200).type('text/plain; charset=utf-8').setHeader('Cache-Control', 'public, max-age=3600').send(body);
});

// Dynamic XML Sitemap (served at both /sitemap.xml and /sitemaps.xml)
seoRouter.get(['/sitemap.xml', '/sitemaps.xml'], async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];

    let products: any[] = [];
    try {
      const dbProducts = await prisma.storefrontProduct.findMany({ orderBy: { sortOrder: 'asc' } });
      products = Array.isArray(dbProducts) && dbProducts.length > 0 ? dbProducts : OFFICIAL_ZYROG_PRODUCTS;
    } catch {
      products = OFFICIAL_ZYROG_PRODUCTS;
    }

    const activeProducts = products.filter((p: any) => p.isAvailable !== false && p.slug);

    const staticEntries: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: '/', changefreq: 'daily', priority: '1.0' },
      { path: '/shop', changefreq: 'daily', priority: '0.9' },
      { path: '/collection/signature', changefreq: 'weekly', priority: '0.8' },
      { path: '/collection/men', changefreq: 'weekly', priority: '0.8' },
      { path: '/collection/women', changefreq: 'weekly', priority: '0.8' },
      { path: '/collection/unisex', changefreq: 'weekly', priority: '0.8' },
      { path: '/scent-finder', changefreq: 'weekly', priority: '0.7' },
      { path: '/track', changefreq: 'weekly', priority: '0.6' },
      { path: '/about', changefreq: 'monthly', priority: '0.6' },
      { path: '/contact', changefreq: 'monthly', priority: '0.6' },
      { path: '/shipping', changefreq: 'monthly', priority: '0.5' },
      { path: '/returns', changefreq: 'monthly', priority: '0.5' },
      { path: '/support', changefreq: 'monthly', priority: '0.5' },
      { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
      { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    ];

    const urlTags: string[] = [];

    for (const entry of staticEntries) {
      urlTags.push(
        `  <url>\n` +
        `    <loc>${escapeXml(`${baseUrl}${entry.path}`)}</loc>\n` +
        `    <lastmod>${today}</lastmod>\n` +
        `    <changefreq>${entry.changefreq}</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`
      );
    }

    for (const prod of activeProducts) {
      const lastmod = String(prod.updatedAt || prod.createdAt || today).split('T')[0];
      const rawImg = String(prod.imageUrl || '').trim();
      const imageUrl = rawImg.startsWith('https://') || rawImg.startsWith('http://')
        ? rawImg
        : rawImg.startsWith('/')
        ? `${baseUrl}${rawImg}`
        : `${baseUrl}/og-preview.jpg`;

      urlTags.push(
        `  <url>\n` +
        `    <loc>${escapeXml(`${baseUrl}/product/${encodeURIComponent(String(prod.slug))}`)}</loc>\n` +
        `    <lastmod>${escapeXml(lastmod)}</lastmod>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>0.85</priority>\n` +
        `    <image:image>\n` +
        `      <image:loc>${escapeXml(imageUrl)}</image:loc>\n` +
        `      <image:title>${escapeXml(`${prod.name} — ZYROG Extrait de Parfum`)}</image:title>\n` +
        `    </image:image>\n` +
        `  </url>`
      );
    }

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `${urlTags.join('\n')}\n` +
      `</urlset>\n`;

    res
      .status(200)
      .type('application/xml; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=1800')
      .send(xml);
  } catch (err) {
    console.error('[SEO Sitemap Error]:', err);
    res.status(500).type('text/plain').send('Failed to generate sitemap');
  }
});
