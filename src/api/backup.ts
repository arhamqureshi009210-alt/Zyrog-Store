import { apiClient, getAuthToken } from './client';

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

  download: async (id: string, filename?: string): Promise<void> => {
    const token = getAuthToken();
    const res = await fetch(`/api/backup/download/${encodeURIComponent(id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error('Failed to download backup.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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

  delete: async (id: string): Promise<void> => {
    return apiClient<void>(`/backup/${id}`, {
      method: 'DELETE',
    });
  },

  getSchedule: async () => {
    return apiClient<{ isConfigured: boolean; message: string }>('/backup/schedule');
  },
};

