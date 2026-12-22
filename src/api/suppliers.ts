import { apiClient } from './client';

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  notes?: string;
  totalPurchasesCount?: number;
  totalPurchasesAmount?: number;
  createdAt: string;
  updatedAt: string;
}

export const suppliersApi = {
  getAll: async (): Promise<Supplier[]> => {
    return apiClient<Supplier[]>('/suppliers');
  },

  create: async (data: Partial<Supplier>): Promise<Supplier> => {
    return apiClient<Supplier>('/suppliers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<Supplier>): Promise<Supplier> => {
    return apiClient<Supplier>(`/suppliers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
