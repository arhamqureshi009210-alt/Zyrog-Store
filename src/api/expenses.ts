import { apiClient } from './client';
import { Expense } from '../types/pos';

export const expensesApi = {
  getAll: async (): Promise<Expense[]> => {
    return apiClient<Expense[]>('/expenses');
  },

  create: async (data: {
    title: string;
    category: string;
    amount: number;
    date?: string;
    notes?: string;
    recordedBy?: string;
  }): Promise<Expense> => {
    return apiClient<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (
    id: string,
    data: Partial<{ title: string; category: string; amount: number; date: string; notes: string }>
  ): Promise<Expense> => {
    return apiClient<Expense>(`/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string): Promise<void> => {
    return apiClient<void>(`/expenses/${id}`, {
      method: 'DELETE',
    });
  },
};
