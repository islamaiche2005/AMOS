import { apiClient } from '../api-client';

export interface GeneralSettings {
  storeName?: string;
  companyName?: string;
  currency?: string;
  timeZone?: string;
  language?: string;
  dateFormat?: string;
  timeFormat?: string;
}

export interface StoreSettings {
  logoUrl?: string;
  faviconUrl?: string;
  storeEmail?: string;
  storePhone?: string;
  storeAddress?: string;
  supportEmail?: string;
}

export interface OrderSettings {
  defaultOrderStatus?: string;
  autoConfirmation?: boolean;
  autoReservation?: boolean;
  orderNumberPrefix?: string;
}

export interface ShippingSettings {
  defaultShippingCompany?: string;
  defaultShippingMethod?: string;
  defaultPackagingCost?: number;
  defaultConfirmationCost?: number;
}

export interface NotificationSettings {
  emailNotifications?: boolean;
  telegramNotifications?: boolean;
  browserNotifications?: boolean;
}

export interface TenantStoreSettings {
  general: GeneralSettings;
  store: StoreSettings;
  orders: OrderSettings;
  shipping: ShippingSettings;
  notifications: NotificationSettings;
}

export const settingsApi = {
  updateGeneralSettings: async (data: GeneralSettings) => {
    const res = await apiClient.patch('/settings/general', data);
    return res.data;
  },

  updateStoreSettings: async (storeId: string, data: StoreSettings) => {
    const res = await apiClient.patch('/settings/store', data, { params: { storeId } });
    return res.data;
  },

  updateOrderSettings: async (storeId: string, data: OrderSettings) => {
    const res = await apiClient.patch('/settings/orders', data, { params: { storeId } });
    return res.data;
  },

  updateShippingSettings: async (storeId: string, data: ShippingSettings) => {
    const res = await apiClient.patch('/settings/shipping', data, { params: { storeId } });
    return res.data;
  },

  updateNotificationSettings: async (storeId: string, data: NotificationSettings) => {
    const res = await apiClient.patch('/settings/notifications', data, { params: { storeId } });
    return res.data;
  }
};
