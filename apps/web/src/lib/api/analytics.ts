import { apiClient } from '../api-client';

export interface AnalyticsData {
  sales: {
    revenue: number;
    previousRevenue?: number;
    revenueSeries: { date: string; value: number }[];
  };
  orders: {
    total: number;
    series: { date: string; value: number }[];
    byStatus: { status: string; count: number }[];
  };
  customers: {
    new: number;
    returning: number;
    growthSeries: { date: string; value: number }[];
  };
  products: {
    topSelling: { name: string; quantity: number }[];
    worstSelling: { name: string; quantity: number }[];
    lowStock: number;
  };
  shipping: {
    deliveryRate: number;
    returnRate: number;
    byStatus: { status: string; count: number }[];
    byWilaya: { wilaya: string; count: number }[];
    byCompany: { company: string; count: number }[];
  };
  finance: {
    revenueTrend: { date: string; value: number }[];
    expenseTrend: { date: string; value: number }[];
    profitTrend: { date: string; value: number }[];
    aovTrend: { date: string; value: number }[];
  };
}

export const AnalyticsApi = {
  getDashboardAnalytics: async (
    range: string = '30d',
    customStart?: string,
    customEnd?: string
  ): Promise<AnalyticsData> => {
    let url = `/analytics/dashboard?range=${range}`;
    if (range === 'custom' && customStart && customEnd) {
      url += `&startDate=${customStart}&endDate=${customEnd}`;
    }
    const res = await apiClient.get(url);
    return res.data;
  },
};
