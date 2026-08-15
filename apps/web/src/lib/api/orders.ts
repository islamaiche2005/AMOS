import { apiClient as defaultClient } from '../api-client';
import { PaginatedData } from '../server-api';
import { OrderOperationalDetail, OrderResponseDto, OrderQueryParams } from '../../types/orders';

export const getOrdersApi = (client = defaultClient) => ({
  getOrders: async (params?: OrderQueryParams): Promise<PaginatedData<OrderResponseDto>> => {
    const response = await client.get<PaginatedData<OrderResponseDto>>('/orders', { params });
    return response.data;
  },

  getStoreOrders: async (
    storeId: string,
    params?: Omit<OrderQueryParams, 'storeId'>,
  ): Promise<PaginatedData<OrderResponseDto>> => {
    const response = await client.get<PaginatedData<OrderResponseDto>>(
      `/orders/stores/${encodeURIComponent(storeId)}`,
      { params },
    );
    return response.data;
  },

  getOrderById: async (id: string): Promise<OrderResponseDto> => {
    const response = await client.get<OrderResponseDto>(`/orders/${id}`);
    return response.data;
  },

  getStoreOrderDetail: async (
    storeId: string,
    id: string,
  ): Promise<OrderOperationalDetail> => {
    const response = await client.get<OrderOperationalDetail>(
      `/orders/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  updateOrderStatus: async (id: string, status: string): Promise<OrderResponseDto> => {
    const response = await client.patch<OrderResponseDto>(`/orders/${id}/status`, { status });
    return response.data;
  }
});

export const ordersApi = getOrdersApi();
