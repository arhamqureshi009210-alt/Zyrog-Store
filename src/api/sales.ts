import { apiClient } from './client';
import { Invoice } from '../types/pos';

export interface CreateSaleItemPayload {
  fragranceId: string;
  mlSize: number;
  withBottle: boolean;
  bottleId?: string | null;
  quantity: number;
}

export interface CreateSalePayload {
  customerId?: string | null;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  items: CreateSaleItemPayload[];
  discountAmount?: number;
  paymentMethod?: string;
  tenderAmount?: number;
  notes?: string;
  staffName?: string;
  splitDetails?: any;
}

export interface VerifiedSaleItem {
  name: string;
  mlSize: number;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  bottleLabel: string;
}

export interface SaleClaimSummary {
  id: string;
  ticketNumber: string;
  invoiceNumber?: string;
  shortCode?: string;
  customerName?: string;
  contactPhone?: string;
  type: 'return' | 'exchange' | 'complaint';
  reason: string;
  message?: string;
  status: 'Open' | 'In Review' | 'Approved' | 'Resolved' | 'Rejected';
  staffNotes?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
}

export interface VerifiedSaleResponse {
  verified: boolean;
  source: string;
  invoiceNumber: string;
  shortCode: string;
  storeName: string;
  storePhone: string;
  returnPolicy: string;
  customerFirstName: string;
  phoneHint: string | null;
  createdAt: string;
  status: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  items: VerifiedSaleItem[];
  expiresAt: string;
  daysElapsed: number;
  daysRemaining: number;
  isWithinReturnWindow: boolean;
  claims: SaleClaimSummary[];
}

export const salesApi = {
  createSale: async (payload: CreateSalePayload): Promise<Invoice> => {
    return apiClient<Invoice>('/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAll: async (limit = 50): Promise<Invoice[]> => {
    return apiClient<Invoice[]>(`/sales?limit=${limit}`);
  },

  getById: async (id: string): Promise<Invoice> => {
    return apiClient<Invoice>(`/sales/${id}`);
  },

  verifyReceipt: async (code: string): Promise<VerifiedSaleResponse> => {
    return apiClient<VerifiedSaleResponse>(`/sales/verify/${encodeURIComponent(code)}`);
  },

  submitClaim: async (
    code: string,
    payload: {
      type: 'return' | 'exchange' | 'complaint';
      reason: string;
      message: string;
      contactPhone: string;
    }
  ): Promise<SaleClaimSummary> => {
    return apiClient<SaleClaimSummary>(`/sales/verify/${encodeURIComponent(code)}/claim`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listClaims: async (): Promise<SaleClaimSummary[]> => {
    return apiClient<SaleClaimSummary[]>('/sales/claims');
  },

  updateClaimStatus: async (
    id: string,
    status: SaleClaimSummary['status'],
    staffNotes?: string
  ): Promise<SaleClaimSummary> => {
    return apiClient<SaleClaimSummary>(`/sales/claims/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, staffNotes }),
    });
  },
};
