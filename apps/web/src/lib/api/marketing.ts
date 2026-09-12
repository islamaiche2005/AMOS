import { apiClient } from '../api-client';

export interface MarketingKPIs {
  totalSpend: number;
  roas: number;
  cpa: number;
  cac: number;
  conversionRate: number;
  cpc: number;
  ctr: number;
  paidRevenue: number;
  organicRevenue: number;
}

export interface MarketingTrend {
  date: string;
  value: number;
}

export interface PlatformData {
  platform: string;
  revenue: number;
  spend: number;
  roas: number;
}

export interface CampaignData {
  id: string;
  name: string;
  revenue: number;
  orders: number;
  spend: number;
  roas: number;
  platform: string;
}

export interface MarketingAnalyticsData {
  kpis: MarketingKPIs;
  trends: {
    roas: MarketingTrend[];
    spend: MarketingTrend[];
    revenue: MarketingTrend[];
  };
  platforms: PlatformData[];
  campaigns: CampaignData[];
}

export interface MarketingPixel {
  id: string;
  storeId: string;
  pixelId: string;
  name: string;
  provider: 'meta' | 'tiktok' | 'snapchat' | 'google';
  isActive: boolean;
  settings?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// Client-side API functions (for use in 'use client' components)
export const marketingApi = {
  getAnalytics: async (storeId: string, params?: Record<string, string>) => {
    const res = await apiClient.get(`/stores/${storeId}/marketing/analytics`, { params });
    return res.data as MarketingAnalyticsData;
  },

  getPixels: async (storeId: string) => {
    const res = await apiClient.get(`/stores/${storeId}/marketing/pixels`);
    return res.data as MarketingPixel[];
  },

  createPixel: async (storeId: string, data: Partial<MarketingPixel>) => {
    const res = await apiClient.post(`/stores/${storeId}/marketing/pixels`, data);
    return res.data as MarketingPixel;
  },

  updatePixel: async (storeId: string, id: string, data: Partial<MarketingPixel>) => {
    const res = await apiClient.patch(`/stores/${storeId}/marketing/pixels/${id}`, data);
    return res.data as MarketingPixel;
  },

  deletePixel: async (storeId: string, id: string) => {
    await apiClient.delete(`/stores/${storeId}/marketing/pixels/${id}`);
  },
};
