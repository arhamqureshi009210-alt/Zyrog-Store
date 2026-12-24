import { apiClient, getAuthToken } from './client';
import { getFreshFirebaseIdToken } from '../firebase/auth';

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

async function authenticatedBlobDownload(
  url: string,
  fallbackFilename: string,
  fallbackError: string
): Promise<void> {
  const buildHeaders = async (forceRefresh = false): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    const token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (typeof window !== 'undefined') {
      const fbToken = await getFreshFirebaseIdToken(forceRefresh).catch(() => null);
      if (fbToken) headers['X-Firebase-Id-Token'] = fbToken;
    }
    return headers;
  };

  let res = await fetch(url, {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: await buildHeaders(false),
  });

  if (res.status === 401) {
    res = await fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: await buildHeaders(true),
    });
  }

  if (!res.ok) {
    let errMsg = fallbackError;
    try {
      const errJson = await res.json();
      if (errJson?.message) errMsg = errJson.message;
    } catch {
      const txt = await res.text().catch(() => '');
      if (txt && txt.length < 220) errMsg = txt;
    }
    throw new Error(`${errMsg} (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  if (!blob || blob.size === 0) {
    throw new Error('Server returned an empty file.');
  }

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackFilename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(objectUrl);
  }, 1500);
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
    await authenticatedBlobDownload(
      `/api/backup/download/${encodeURIComponent(id)}`,
      filename || `${id}.json`,
      'Failed to download backup.'
    );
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

  exportExcel: async (filename?: string): Promise<void> => {
    const stamp = new Date().toISOString().slice(0, 10);
    await authenticatedBlobDownload(
      '/api/backup/export-excel',
      filename || `zyrog-report-${stamp}.xlsx`,
      'Failed to export Excel report.'
    );
  },

  downloadExcel: async (id: string, filename?: string): Promise<void> => {
    const base = (filename || id).replace(/\.json$/i, '');
    await authenticatedBlobDownload(
      `/api/backup/download-excel/${encodeURIComponent(id)}`,
      `${base}.xlsx`,
      'Failed to download Excel workbook for this archive.'
    );
  },

  archiveAndReset: async (params: {
    notes?: string;
    confirmPhrase: string;
    resetCredits?: boolean;
    resetCompletedOrdersOnly?: boolean;
  }): Promise<{
    metadata: BackupMetadata;
    excelDownloadUrl: string;
    jsonDownloadUrl: string;
    clearedCounts: Record<string, number>;
  }> => {
    return apiClient('/backup/archive-reset', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  getSheetsConfig: async (): Promise<any | null> => {
    return apiClient<any | null>('/backup/sheets-config');
  },

  saveSheetsConfig: async (config: any | null): Promise<any | null> => {
    return apiClient<any | null>('/backup/sheets-config', {
      method: 'PUT',
      body: JSON.stringify(config || {}),
    });
  },

  getSchedule: async () => {
    return apiClient<{ isConfigured: boolean; message: string }>('/backup/schedule');
  },
};

