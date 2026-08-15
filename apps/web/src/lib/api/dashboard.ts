import { apiClient } from '../api-client';

export interface DashboardOverview {
  orders: {
    total: number;
    today: number;
    pending: number;
    confirmed: number;
    processing: number;
    shipped: number;
    delivered: number;
    returned: number;
  };
  finance: {
    revenue: number;
    expenses: number;
    netProfit: number;
    aov: number;
  };
  customers: {
    total: number;
    newToday: number;
    returning: number;
  };
  products: {
    total: number;
    lowStock: number;
    bestSelling: { name: string; totalSold: number }[];
  };
  shipping: {
    pending: number;
    delivered: number;
    returned: number;
  };
  latestOrders: {
    id: string;
    orderNumber: string;
    status: string;
    total: number;
    createdAt: string;
    customerName: string;
  }[];
  topWilayas: {
    wilaya: string;
    orders: number;
    deliveryRate: number;
  }[];
}

export const DashboardApi = {
  getOverview: async (): Promise<DashboardOverview> => {
    const res = await apiClient.get('/dashboard/overview');
    return res.data;
  },
  getStoreOperationalOverview: async (storeId: string): Promise<StoreOperationalOverview> => {
    const res = await apiClient.get(`/dashboard/stores/${encodeURIComponent(storeId)}/overview`);
    return res.data;
  },
};

export interface StoreOperationalOverview {
  scope: { storeId: string };
  metrics: {
    totalOrders: number;
    ordersToday: number;
    awaitingConfirmation: number;
    confirmed: number;
    fulfillmentPending: number;
    fulfillmentReady: number;
    shipmentsCreated: number;
    delivered: number;
    shortageItems: number;
  };
  latestOrders: Array<{
    id: string;
    reference: string;
    commerceState: string;
    confirmationState: string | null;
    fulfillmentState: string | null;
    total: number;
    currency: string;
    customerName: string | null;
    createdAt: string;
  }>;
}
