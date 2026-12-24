import { useState, useEffect, useCallback } from 'react';
import { StorefrontProduct, WebsiteConfig } from '../types/storefront';
import { DEFAULT_WEBSITE_CONFIG } from '../data/officialCatalog';
import { storefrontApi } from '../api/storefront';

export function useStorefrontData(onProductsSynced?: (products: StorefrontProduct[]) => void) {
  const [websiteConfig, setWebsiteConfig] = useState<WebsiteConfig>(DEFAULT_WEBSITE_CONFIG);
  const [storeProducts, setStoreProducts] = useState<StorefrontProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastOrderStatusEvent, setLastOrderStatusEvent] = useState<{
    orderNumber: string;
    status: string;
    updatedAt: string;
  } | null>(null);

  const loadStorefrontCatalog = useCallback(async () => {
    setError(null);
    try {
      const res = await storefrontApi.getCatalog();
      if (res?.config) {
        setWebsiteConfig(res.config);
      }
      if (Array.isArray(res?.products)) {
        setStoreProducts(res.products);
        onProductsSynced?.(res.products);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load the ZYROG fragrance catalog.');
    } finally {
      setIsLoading(false);
    }
  }, [onProductsSynced]);

  useEffect(() => {
    void loadStorefrontCatalog();
  }, [loadStorefrontCatalog]);

  useEffect(() => {
    const unsub = storefrontApi.subscribePublicEvents({
      onCatalogUpdated: (products) => {
        if (Array.isArray(products)) {
          setStoreProducts(products);
          onProductsSynced?.(products);
        } else {
          void loadStorefrontCatalog();
        }
      },
      onWebsiteUpdated: (cfg) => setWebsiteConfig(cfg),
      onInventoryUpdated: () => void loadStorefrontCatalog(),
      onOrderStatus: (evt) => setLastOrderStatusEvent(evt),
      onReconnect: () => void loadStorefrontCatalog(),
    });
    return unsub;
  }, [loadStorefrontCatalog, onProductsSynced]);

  return {
    websiteConfig,
    setWebsiteConfig,
    storeProducts,
    setStoreProducts,
    isLoading,
    error,
    reload: loadStorefrontCatalog,
    lastOrderStatusEvent,
  };
}
