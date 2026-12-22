import { useState, useEffect, useCallback } from 'react';

const WISHLIST_KEY = 'zyrog_wishlist_v1';
const RECENTLY_VIEWED_KEY = 'zyrog_recently_viewed_v1';
const COMPARE_KEY = 'zyrog_compare_v1';

export function useCustomerEngagement() {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(0, 3);
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {}
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(recentlyViewedIds));
    } catch {}
  }, [recentlyViewedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(compareIds));
    } catch {}
  }, [compareIds]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  }, []);

  const trackViewedProduct = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 6));
  }, []);

  const toggleCompare = useCallback((productId: string): 'added' | 'removed' | 'full' => {
    let outcome: 'added' | 'removed' | 'full' = 'added';
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        outcome = 'removed';
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        outcome = 'full';
        return prev;
      }
      outcome = 'added';
      return [...prev, productId];
    });
    return outcome;
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
  }, []);

  return {
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    trackViewedProduct,
    compareIds,
    toggleCompare,
    clearCompare,
  };
}
