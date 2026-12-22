import { apiClient } from './client';

export interface BackupMetadata {
  id: string;
  filename: string;
  timestamp: string;
  version: string;
  app: string;
  sizeBytes: number;
  checksum: string;
  recordCounts: {
    users: number;
    fragrances: number;
    bottles: number;
    customers: number;
    sales: number;
    saleItems: number;
    inventoryTransactions: number;
    expenses: number;
    purchases: number;
    auditLogs: number;
    mlSizes: number;
    settingsKeys: number;
  };
  financialSummary: {
    totalRevenue: number;
    totalGrossProfit: number;
    totalExpenses: number;
    totalNetProfit: number;
  };
  createdBy: string;
  notes?: string;
}

export const backupApi = {
  list: async (): Promise<BackupMetadata[]> => {
    return apiClient<BackupMetadata[]>('/backup');
  },

  create: async (notes?: string): Promise<{ metadata: BackupMetadata; downloadUrl: string }> => {
    return apiClient<{ metadata: BackupMetadata; downloadUrl: string }>('/backup', {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  },

  validate: async (params: { backupId?: string; backupData?: any }) => {
    return apiClient<any>('/backup/validate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  restoreTest: async (params: { backupId?: string; backupData?: any }) => {
    return apiClient<any>('/backup/restore-test', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  restore: async (params: { confirm: boolean; backupId?: string; backupData?: any }) => {
    return apiClient<any>('/backup/restore', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  delete: async (id: string): Promise<void> => {
    return apiClient<void>(`/backup/${id}`, {
      method: 'DELETE',
    });
  },

  getSchedule: async () => {
    return apiClient<{ isConfigured: boolean; message: string }>('/backup/schedule');
  },
};
