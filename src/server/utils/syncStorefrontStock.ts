import { prisma } from '../../db/prisma';

/**
 * Syncs public-safe oil stockMl (NEVER costPerMl or wholesale data) from internal
 * POS `fragrances` records onto public `storefrontProducts` documents so every
 * unauthenticated website visitor immediately sees accurate Out of Stock status.
 *
 * Returns the updated storefrontProduct IDs (if any changed).
 */
export async function syncStorefrontStockForFragrances(
  targetFragranceIds?: string[]
): Promise<string[]> {
  try {
    const [fragrances, products] = await Promise.all([
      prisma.fragrance.findMany().catch(() => null),
      prisma.storefrontProduct.findMany().catch(() => null),
    ]);

    if (!Array.isArray(fragrances) || !Array.isArray(products) || products.length === 0) {
      return [];
    }

    const filterSet =
      Array.isArray(targetFragranceIds) && targetFragranceIds.length > 0
        ? new Set(targetFragranceIds.map(String))
        : null;

    const fragMap = new Map<string, any>();
    for (const f of fragrances) {
      if (f?.id) fragMap.set(String(f.id), f);
    }

    const now = new Date().toISOString();
    const updatedProductIds: string[] = [];

    for (const p of products) {
      if (!p?.id || !p?.fragranceId) continue;
      if (filterSet && !filterSet.has(String(p.fragranceId))) continue;

      const linked = fragMap.get(String(p.fragranceId));
      if (!linked) continue;

      const nextStockMl =
        linked.isActive === false ? 0 : Math.max(0, Number(linked.stockMl) || 0);
      const prevStockMl =
        typeof p.stockMl === 'number' && Number.isFinite(p.stockMl) ? p.stockMl : undefined;

      if (prevStockMl !== nextStockMl) {
        await prisma.storefrontProduct
          .update({
            where: { id: String(p.id) },
            data: { stockMl: nextStockMl, updatedAt: now },
          })
          .catch(() => {});
        updatedProductIds.push(String(p.id));
      }
    }

    return updatedProductIds;
  } catch {
    return [];
  }
}
