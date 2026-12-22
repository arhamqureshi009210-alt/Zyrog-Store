import { useState, useEffect, useCallback, useMemo } from 'react';
import { StorefrontProduct, StoreCartItem } from '../types/storefront';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORE_CART_KEY = 'zyrog_store_cart_v1';
const THEME_PREF_KEY = 'zyrog_theme_pref_v1';

export function useStorePreferences(pathname: string) {
  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(THEME_PREF_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'light';
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const handleChangeTheme = useCallback((pref: ThemePreference) => {
    setThemePref(pref);
    try {
      localStorage.setItem(THEME_PREF_KEY, pref);
    } catch {}
  }, []);

  const isDarkTheme = themePref === 'system' ? systemPrefersDark : themePref === 'dark';

  useEffect(() => {
    const isPortal = pathname === '/pos' || pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/login';
    document.documentElement.classList.toggle('dark', isPortal ? true : isDarkTheme);
  }, [isDarkTheme, pathname]);

  const [storeCart, setStoreCart] = useState<StoreCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORE_CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_CART_KEY, JSON.stringify(storeCart));
    } catch {}
  }, [storeCart]);

  const syncCatalogPrices = useCallback((products: StorefrontProduct[]) => {
    setStoreCart((prev) =>
      prev.map((item) => {
        const latest = products.find((p) => p.id === item.product.id);
        if (!latest) return item;
        const size = latest.sizes.find((s) => s.ml === item.ml);
        return {
          ...item,
          product: latest,
          unitPrice: size ? size.price : item.unitPrice,
        };
      })
    );
  }, []);

  const addToCart = useCallback(
    (product: StorefrontProduct, ml: number, qty = 1, openDrawer = true) => {
      if (!product.isAvailable) return;
      const size = product.sizes.find((s) => s.ml === ml && s.isAvailable !== false);
      if (!size) return;
      const key = `${product.id}:${ml}`;
      setStoreCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            product,
            unitPrice: size.price,
            quantity: Math.min(25, next[idx].quantity + qty),
          };
          return next;
        }
        return [...prev, { key, product, ml, unitPrice: size.price, quantity: Math.min(25, qty) }];
      });
      if (openDrawer) setIsCartDrawerOpen(true);
    },
    []
  );

  const updateCartQty = useCallback((key: string, delta: number) => {
    setStoreCart((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          const nextQty = Math.min(25, it.quantity + delta);
          return nextQty <= 0 ? null : { ...it, quantity: nextQty };
        })
        .filter(Boolean) as StoreCartItem[]
    );
  }, []);

  const removeCartItem = useCallback((key: string) => {
    setStoreCart((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setStoreCart([]);
  }, []);

  const storeCartCount = useMemo(
    () => storeCart.reduce((sum, it) => sum + it.quantity, 0),
    [storeCart]
  );

  return {
    themePref,
    handleChangeTheme,
    isDarkTheme,
    storeCart,
    storeCartCount,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearCart,
    syncCatalogPrices,
  };
}
