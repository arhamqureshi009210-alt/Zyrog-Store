import { apiClient } from './client';
import { Fragrance } from '../types/pos';

export const fragrancesApi = {
  getAll: async (): Promise<Fragrance[]> => {
    return apiClient<Fragrance[]>('/fragrances');
  },

  create: async (data: Partial<Fragrance>): Promise<Fragrance> => {
    return apiClient<Fragrance>('/fragrances', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<Fragrance>): Promise<Fragrance> => {
    return apiClient<Fragrance>(`/fragrances/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  toggleStatus: async (id: string): Promise<Fragrance> => {
    return apiClient<Fragrance>(`/fragrances/${id}/status`, {
      method: 'PATCH',
    });
  },

  delete: async (id: string): Promise<void> => {
    await apiClient<void>(`/fragrances/${id}`, {
      method: 'DELETE',
    });
  },
};
