import { fetchServerData } from '../server-api';
import { MarketingAnalyticsData } from './marketing';

// Server-side API functions (for use in Server Components)
export const marketingServerApi = {
  getAnalytics: async (storeId: string, range: string, startDate?: string, endDate?: string) => {
    const params: Record<string, string> = { range };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    
    try {
      const data = await fetchServerData<MarketingAnalyticsData>(`/stores/${storeId}/marketing/analytics`, params);
      return data;
    } catch (e) {
      console.error('Failed to fetch marketing analytics', e);
      return null;
    }
  }
};
