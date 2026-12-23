import { apiClient } from './client';
import { Fragrance, Bottle, InventoryMovement, LiquidStockState, MlMixFormula } from '../types/pos';

export interface InventoryResponse {
  fragrances: Fragrance[];
  bottles: Bottle[];
  liquidStock: LiquidStockState;
  mixFormulas: MlMixFormula[];
}

export const inventoryApi = {
  getInventory: async (): Promise<InventoryResponse> => {
    return apiClient<InventoryResponse>('/inventory');
  },

  getTransactions: async (): Promise<InventoryMovement[]> => {
    return apiClient<InventoryMovement[]>('/inventory/transactions');
  },

  adjustStock: async (data: {
    itemType: 'fragrance' | 'bottle' | 'liquid';
    itemId: string;
    quantityChange: number;
    movementType?: string;
    notes?: string;
    performedBy?: string;
  }): Promise<{ transaction: InventoryMovement; newStock: number }> => {
    return apiClient<{ transaction: InventoryMovement; newStock: number }>('/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLiquidSettings: async (
    patch: Partial<Pick<LiquidStockState, 'name' | 'minStockAlertMl' | 'costPerMl' | 'pricePerMl'>>
  ): Promise<LiquidStockState> => {
    return apiClient<LiquidStockState>('/inventory/liquid-settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  updateMixFormulas: async (formulas: MlMixFormula[]): Promise<MlMixFormula[]> => {
    return apiClient<MlMixFormula[]>('/inventory/mix-formulas', {
      method: 'PUT',
      body: JSON.stringify({ formulas }),
    });
  },

  createBottle: async (data: Partial<Bottle>): Promise<Bottle> => {
    return apiClient<Bottle>('/inventory/bottles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateBottle: async (id: string, data: Partial<Bottle>): Promise<Bottle> => {
    return apiClient<Bottle>(`/inventory/bottles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
