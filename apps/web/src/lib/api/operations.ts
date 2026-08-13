import { apiClient } from '../api-client';
import {
  ConfirmationQueueParams,
  ConfirmationWorkItem,
  FulfillmentQueueParams,
  FulfillmentWorkItem,
  QueueResponse,
} from '@/types/operations';

export const confirmationCenterApi = {
  list: async (storeId: string, params: ConfirmationQueueParams = {}) => {
    const response = await apiClient.get<QueueResponse<ConfirmationWorkItem>>(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}`,
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, orderId: string) => {
    const response = await apiClient.get<ConfirmationWorkItem>(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}`,
    );
    return response.data;
  },
};

export const fulfillmentCenterApi = {
  list: async (storeId: string, params: FulfillmentQueueParams = {}) => {
    const response = await apiClient.get<QueueResponse<FulfillmentWorkItem>>(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}`,
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, orderId: string) => {
    const response = await apiClient.get<FulfillmentWorkItem>(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}`,
    );
    return response.data;
  },
};
