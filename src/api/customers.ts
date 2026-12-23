import { apiClient } from './client';
import { Customer } from '../types/pos';

export const customersApi = {
  getAll: async (): Promise<Customer[]> => {
    return apiClient<Customer[]>('/customers');
  },

  create: async (data: Partial<Customer>): Promise<Customer> => {
    return apiClient<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<Customer>): Promise<Customer> => {
    return apiClient<Customer>(`/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  payCredit: async (id: string, amount: number, notes?: string): Promise<Customer> => {
    return apiClient<Customer>(`/customers/${id}/pay-credit`, {
      method: 'POST',
      body: JSON.stringify({ amount, notes }),
    });
  },
};
