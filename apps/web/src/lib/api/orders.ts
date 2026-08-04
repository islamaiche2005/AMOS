import { apiClient as defaultClient } from '../api-client';
import { OrderResponseDto, OrderQueryParams } from '../../types/orders';

export const getOrdersApi = (client = defaultClient) => ({
  getOrders: async (params?: OrderQueryParams): Promise<OrderResponseDto[]> => {
    const response = await client.get<OrderResponseDto[]>('/orders', { params });
    return response.data;
  },

  getOrderById: async (id: string): Promise<OrderResponseDto> => {
    const response = await client.get<OrderResponseDto>(`/orders/${id}`);
    return response.data;
  }
});

export const ordersApi = getOrdersApi();
