import { fetchServerData } from '../server-api';
import { CommunicationTemplate, DelayedOrder } from './communication';

export const communicationServerApi = {
  getDelayedOrders: async (limit: number = 50, offset: number = 0) => {
    return await fetchServerData<{ items: DelayedOrder[], total: number }>(`/communication/delayed-orders`, { limit, offset });
  },
  
  getTemplates: async () => {
    return await fetchServerData<CommunicationTemplate[]>('/communication/templates');
  }
};
