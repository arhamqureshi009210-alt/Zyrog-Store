import { apiClient } from './client';
import {
  DiscountCode,
  DiscountValidationResult,
  ProductReview,
  RestockAlert,
  SalesReportData,
  StockAlertItem,
} from '../types/storefront';

export const customerFeaturesApi = {
  // Promo / Discount Codes
  validateDiscount: async (code: string, subtotal: number): Promise<DiscountValidationResult> => {
    return apiClient<DiscountValidationResult>('/discounts/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
  },

  listDiscounts: async (): Promise<DiscountCode[]> => {
    return apiClient<DiscountCode[]>('/discounts');
  },

  createDiscount: async (payload: Partial<DiscountCode>): Promise<DiscountCode> => {
    return apiClient<DiscountCode>('/discounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDiscount: async (id: string, payload: Partial<DiscountCode>): Promise<DiscountCode> => {
    return apiClient<DiscountCode>(`/discounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteDiscount: async (id: string): Promise<void> => {
    await apiClient<void>(`/discounts/${id}`, { method: 'DELETE' });
  },

  // Verified Reviews
  getProductReviews: async (
    productId: string
  ): Promise<{ reviews: ProductReview[]; count: number; averageRating: number }> => {
    return apiClient<{ reviews: ProductReview[]; count: number; averageRating: number }>(
      `/reviews/product/${encodeURIComponent(productId)}`
    );
  },

  submitReview: async (payload: {
    productId: string;
    customerName: string;
    orderReference: string;
    customerPhone: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<{ id: string; status: string }> => {
    return apiClient<{ id: string; status: string }>('/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAdminReviews: async (): Promise<ProductReview[]> => {
    return apiClient<ProductReview[]>('/reviews/admin');
  },

  moderateReview: async (id: string, status: 'approved' | 'rejected'): Promise<ProductReview> => {
    return apiClient<ProductReview>(`/reviews/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  deleteReview: async (id: string): Promise<void> => {
    await apiClient<void>(`/reviews/${id}`, { method: 'DELETE' });
  },

  // Restock "Notify Me" Alerts
  subscribeRestockAlert: async (payload: {
    productId: string;
    mlSize: number;
    customerPhone?: string;
    customerEmail?: string;
    consent: boolean;
  }): Promise<{ id: string }> => {
    return apiClient<{ id: string }>('/restock-alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listRestockAlerts: async (): Promise<RestockAlert[]> => {
    return apiClient<RestockAlert[]>('/restock-alerts');
  },

  markRestockNotified: async (id: string): Promise<RestockAlert> => {
    return apiClient<RestockAlert>(`/restock-alerts/${id}`, { method: 'PATCH' });
  },

  // Deduped Inventory Low-Stock Alerts & Admin Sales Reports
  getLowStockAlerts: async (): Promise<StockAlertItem[]> => {
    return apiClient<StockAlertItem[]>('/inventory/alerts');
  },

  ackLowStockAlert: async (itemType: 'fragrance' | 'bottle', itemId: string): Promise<void> => {
    await apiClient('/inventory/alerts/ack', {
      method: 'POST',
      body: JSON.stringify({ itemType, itemId }),
    });
  },

  getSalesReport: async (period: '7d' | '30d' | '90d' | 'year' | 'all'): Promise<SalesReportData> => {
    return apiClient<SalesReportData>(`/dashboard/reports?period=${encodeURIComponent(period)}`);
  },
};
