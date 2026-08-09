import { apiClient } from '../api-client';

export interface CommunicationTemplate {
  id: string;
  code: string;
  name: string;
  description?: string;
  body: string;
  variables: any;
}

export interface DelayedOrder {
  id: string;
  orderNumber: string;
  status: string;
  customer?: {
    firstName: string;
    lastName: string;
    phonePrimary: string;
  };
  delayHours: number;
  lastNotification?: string;
  lastTemplateCode?: string;
}

export const communicationApi = {
  getDelayedOrders: async (limit: number = 50, offset: number = 0) => {
    const res = await apiClient.get<{ items: DelayedOrder[], total: number }>(`/communication/delayed-orders?limit=${limit}&offset=${offset}`);
    return res.data;
  },
  
  getTemplates: async () => {
    const res = await apiClient.get<CommunicationTemplate[]>('/communication/templates');
    return res.data;
  },

  previewMessage: async (orderId: string, templateId: string) => {
    const res = await apiClient.post<{ text: string, whatsappUrl: string, phone: string }>(`/communication/delayed-orders/${orderId}/preview`, { templateId });
    return res.data;
  },

  markNotified: async (orderId: string, templateId: string, force: boolean = false) => {
    const res = await apiClient.post(`/communication/delayed-orders/${orderId}/mark-notified`, { templateId, force });
    return res.data;
  },
  
  bulkPreview: async (orderIds: string[], templateId: string) => {
    const res = await apiClient.post(`/communication/delayed-orders/bulk-preview`, { orderIds, templateId });
    return res.data;
  },

  bulkMarkNotified: async (orderIds: string[], templateId: string, force: boolean = false) => {
    const res = await apiClient.post(`/communication/delayed-orders/bulk-mark-notified`, { orderIds, templateId, force });
    return res.data;
  }
};
