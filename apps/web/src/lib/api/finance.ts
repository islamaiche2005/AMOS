import { apiClient } from '../api-client';

export interface FinanceSummary {
  revenue: number;
  expenses: {
    productCost: number;
    shippingCost: number;
    packagingCost: number;
    confirmationCost: number;
    advertisingCost: number;
  };
  netProfit: number;
}

export interface FinanceTransaction {
  id: string;
  orderId: string;
  orderNumber: string;
  date: string;
  type: string;
  customer: { id: string; firstName: string; lastName: string; phone: string } | null;
  amount: number;
  revenue: number;
  productCost: number;
  shippingCost: number;
  packagingCost: number;
  confirmationCost: number;
  advertisingCost: number;
  status: string;
}

export const FinanceApi = {
  getSummary: async (): Promise<FinanceSummary> => {
    const response = await apiClient.get('/finance/summary');
    return response.data;
  },

  getTransactions: async (params?: { skip?: number; take?: number }): Promise<{ items: FinanceTransaction[]; total: number }> => {
    const response = await apiClient.get('/finance/transactions', { params });
    return response.data;
  },

  updateSettings: async (payload: { packagingCost: number; confirmationCost: number }) => {
    const response = await apiClient.patch('/finance/settings', payload);
    return response.data;
  },

  updateAdvertisingCost: async (orderId: string, amount: number) => {
    const response = await apiClient.patch(`/finance/orders/${orderId}/advertising`, { amount });
    return response.data;
  }
};
