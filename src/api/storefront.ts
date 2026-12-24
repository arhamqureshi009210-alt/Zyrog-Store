import { apiClient } from './client';
import { StorefrontProduct, WebsiteConfig } from '../types/storefront';

export interface StorefrontCatalogResponse {
  config: WebsiteConfig;
  products: StorefrontProduct[];
}

export interface AdminStorefrontResponse {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  fragrances: Array<{
    id: string;
    name: string;
    category: string;
    stockMl: number;
  }>;
}

export const storefrontApi = {
  getCatalog: async (): Promise<StorefrontCatalogResponse> => {
    return apiClient<StorefrontCatalogResponse>('/storefront/catalog');
  },

  getProduct: async (slug: string): Promise<StorefrontProduct> => {
    return apiClient<StorefrontProduct>(`/storefront/products/${encodeURIComponent(slug)}`);
  },

  getAdminAll: async (): Promise<AdminStorefrontResponse> => {
    return apiClient<AdminStorefrontResponse>('/storefront/admin/all');
  },

  updateConfig: async (patch: Partial<WebsiteConfig>): Promise<WebsiteConfig> => {
    return apiClient<WebsiteConfig>('/storefront/config', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  createProduct: async (data: any): Promise<StorefrontProduct> => {
    return apiClient<StorefrontProduct>('/storefront/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateProduct: async (id: string, patch: any): Promise<StorefrontProduct> => {
    return apiClient<StorefrontProduct>(`/storefront/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteProduct: async (id: string): Promise<void> => {
    await apiClient(`/storefront/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  /**
   * Public SSE stream for live catalog updates, website editor changes, and order status updates.
   */
  subscribePublicEvents: (handlers: {
    onCatalogUpdated?: (products?: StorefrontProduct[]) => void;
    onWebsiteUpdated?: (config: WebsiteConfig) => void;
    onInventoryUpdated?: (ids: string[]) => void;
    onOrderStatus?: (evt: { orderNumber: string; status: string; updatedAt: string }) => void;
    onReconnect?: () => void;
  }): (() => void) => {
    if (typeof EventSource === 'undefined') return () => {};
    const es = new EventSource('/api/storefront/stream');
    let hasOpenedOnce = false;

    es.onopen = () => {
      if (hasOpenedOnce) {
        handlers.onReconnect?.();
      } else {
        hasOpenedOnce = true;
      }
    };

    es.addEventListener('catalog:updated', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        handlers.onCatalogUpdated?.(Array.isArray(data?.products) ? data.products : undefined);
      } catch {
        handlers.onCatalogUpdated?.(undefined);
      }
    });

    es.addEventListener('website:updated', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data?.config) handlers.onWebsiteUpdated?.(data.config);
      } catch {}
    });

    es.addEventListener('inventory:updated', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        handlers.onInventoryUpdated?.(
          Array.isArray(data?.updatedFragranceIds) ? data.updatedFragranceIds : []
        );
      } catch {
        handlers.onInventoryUpdated?.([]);
      }
    });

    es.addEventListener('order:status', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data?.orderNumber && data?.status) handlers.onOrderStatus?.(data);
      } catch {}
    });

    return () => {
      es.close();
    };
  },
};
