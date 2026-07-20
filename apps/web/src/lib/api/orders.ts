import { api, ApiResponse } from '../api';
import { OrderResponseDto, OrderQueryParams } from '../../types/orders';

export const ordersApi = {
  getOrders: async (params?: OrderQueryParams): Promise<ApiResponse<OrderResponseDto[]>> => {
    // Note: The backend currently returns Order[] directly instead of ApiResponse format in the prototype phase,
    // so we wrap it here if necessary, or just return as is if the backend already wraps it.
    // Assuming backend returns an array directly for now based on OrdersController.
    const response = await api.get<OrderResponseDto[]>('/orders', params as any);
    // If backend doesn't wrap in { data: [] }, we might need to adjust this depending on how api.ts handles it.
    // Our api client assumes standard { data: ... } JSON from backend. Let's assume standard for future proofing.
    return response as any; // Using any temporarily to bypass standard ApiResponse wrapper if it's just an array.
  },

  getOrderById: async (id: string): Promise<ApiResponse<OrderResponseDto>> => {
    return api.get<OrderResponseDto>(`/orders/${id}`);
  }
};
