import { apiClient } from './client';
import { BusinessSettings, MlSize } from '../types/pos';

export interface SettingsResponse {
  businessSettings: BusinessSettings;
  mlSizes: MlSize[];
}

export const settingsApi = {
  getSettings: async (): Promise<SettingsResponse> => {
    return apiClient<SettingsResponse>('/settings');
  },

  updateSettings: async (data: Partial<BusinessSettings>): Promise<BusinessSettings> => {
    return apiClient<BusinessSettings>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  createMlSize: async (data: { ml: number; label?: string; isActive?: boolean }): Promise<MlSize> => {
    return apiClient<MlSize>('/settings/ml-sizes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateMlSize: async (id: string, data: Partial<MlSize>): Promise<MlSize> => {
    return apiClient<MlSize>(`/settings/ml-sizes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
