import { apiClient } from './client';

export interface PurchaseRecord {
  id: string;
  itemType: 'fragrance' | 'bottle';
  itemId: string;
  itemName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  supplier?: string;
  invoiceRef?: string;
  receivedDate: string;
  notes?: string;
}

export const purchasesApi = {
  getAll: async (): Promise<PurchaseRecord[]> => {
    return apiClient<PurchaseRecord[]>('/purchases');
  },

  create: async (data: {
    itemType: 'fragrance' | 'bottle';
    itemId: string;
    quantity: number;
    unitCost: number;
    supplier?: string;
    invoiceRef?: string;
    notes?: string;
    updateItemCost?: boolean;
  }): Promise<PurchaseRecord> => {
    return apiClient<PurchaseRecord>('/purchases', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
