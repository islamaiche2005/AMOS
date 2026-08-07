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
  pixelId: string;
  name?: string;
  platform?: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

// Client-side API functions (for use in 'use client' components)
export const marketingApi = {
  getPixels: async () => {
    const res = await apiClient.get('/marketing/pixels');
    return res.data as MarketingPixel[];
  },

  createPixel: async (data: Partial<MarketingPixel>) => {
    const res = await apiClient.post('/marketing/pixels', data);
    return res.data as MarketingPixel;
  },

  updatePixel: async (id: string, data: Partial<MarketingPixel>) => {
    const res = await apiClient.patch(`/marketing/pixels/${id}`, data);
    return res.data as MarketingPixel;
  },

  deletePixel: async (id: string) => {
    await apiClient.delete(`/marketing/pixels/${id}`);
  }
};
