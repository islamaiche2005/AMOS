import { fetchServerData } from '../server-api';
import { TenantStoreSettings } from './settings';

export const settingsServerApi = {
  getSettings: async (storeId?: string): Promise<TenantStoreSettings> => {
    try {
      const data = await fetchServerData<TenantStoreSettings>('/settings', storeId ? { storeId } : {});
      return data;
    } catch (error) {
      console.error('Error fetching settings:', error);
      // Fallback defaults to prevent crashes on missing setup
      return {
        general: { currency: 'DZD', language: 'en', timeZone: 'UTC' },
        store: {},
        orders: { defaultOrderStatus: 'PENDING', autoConfirmation: false, autoReservation: true },
        shipping: { defaultPackagingCost: 0, defaultConfirmationCost: 0 },
        notifications: { emailNotifications: true, browserNotifications: true, telegramNotifications: false }
      };
    }
  },
};
