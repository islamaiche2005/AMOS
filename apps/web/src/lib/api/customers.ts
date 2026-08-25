import { apiClient as defaultClient } from '../api-client';
import { PaginatedData } from '../server-api';
import {
  CustomerOperationsListItem,
  CustomerOperationsPage,
  CustomerOperationsParams,
  CustomerOperationsProfile,
  CustomerOrderHistoryItem,
  CustomerResponseDto,
  ListCustomersParams,
} from '../../types/customers';

export const getCustomersApi = (client = defaultClient) => ({
  getCustomers: async (params?: ListCustomersParams): Promise<PaginatedData<CustomerResponseDto>> => {
    const response = await client.get<PaginatedData<CustomerResponseDto>>('/customers', { params });
    return response.data;
  },

  getCustomerById: async (id: string): Promise<CustomerResponseDto> => {
    const response = await client.get<CustomerResponseDto>(`/customers/${id}`);
    return response.data;
  },
});

export const customersApi = getCustomersApi();

export const customerOperationsApi = {
  list: async (storeId: string, params: CustomerOperationsParams = {}) => {
    const response = await defaultClient.get<CustomerOperationsPage<CustomerOperationsListItem>>(
      `/stores/${encodeURIComponent(storeId)}/customers`,
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, customerId: string) => {
    const response = await defaultClient.get<CustomerOperationsProfile>(
      `/stores/${encodeURIComponent(storeId)}/customers/${encodeURIComponent(customerId)}`,
    );
    return response.data;
  },
  orderHistory: async (storeId: string, customerId: string, page = 1, limit = 10) => {
    const response = await defaultClient.get<CustomerOperationsPage<CustomerOrderHistoryItem>>(
      `/stores/${encodeURIComponent(storeId)}/customers/${encodeURIComponent(customerId)}/orders`,
      { params: { page, limit } },
    );
    return response.data;
  },
};
