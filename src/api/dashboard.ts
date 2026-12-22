import { apiClient } from './client';
import { DashboardMetrics, Invoice } from '../types/pos';

export interface DashboardSummaryResponse {
  metrics: DashboardMetrics & {
    period: string;
    periodSales: number;
    periodOrdersCount: number;
    periodProductCost: number;
    periodGrossProfit: number;
    periodExpenses: number;
    periodNetProfit: number;
    paymentBreakdown: Record<string, number>;
  };
  recentInvoices: Invoice[];
}

export const dashboardApi = {
  getSummary: async (period = 'today'): Promise<DashboardSummaryResponse> => {
    return apiClient<DashboardSummaryResponse>(`/dashboard/summary?period=${period}`);
  },
};
