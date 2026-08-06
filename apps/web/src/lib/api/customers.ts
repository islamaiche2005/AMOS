import { apiClient as defaultClient } from '../api-client';
import { PaginatedData } from '../server-api';
import { CustomerResponseDto, ListCustomersParams } from '../../types/customers';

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
