import { apiClient as defaultClient } from '../api-client';
import { ShippingCompany, ShippingRate, ShipmentResponse } from '../../types/shipping';

export const getShippingApi = (client = defaultClient) => ({
  // Companies
  getCompanies: async (): Promise<ShippingCompany[]> => {
    const response = await client.get<ShippingCompany[]>('/shipping-companies');
    // AMOS API sometimes wraps arrays in `data` field depending on standard interceptor.
    return (response.data as any).data || response.data;
  },
  
  getCompany: async (id: string): Promise<ShippingCompany> => {
    const response = await client.get<ShippingCompany>(`/shipping-companies/${id}`);
    return (response.data as any).data || response.data;
  },

  createCompany: async (data: Partial<ShippingCompany> & { code: string }): Promise<ShippingCompany> => {
    const response = await client.post<ShippingCompany>('/shipping-companies', data);
    return (response.data as any).data || response.data;
  },

  updateCompany: async (id: string, data: Partial<ShippingCompany>): Promise<ShippingCompany> => {
    const response = await client.patch<ShippingCompany>(`/shipping-companies/${id}`, data);
    return (response.data as any).data || response.data;
  },

  // Rates
  getRates: async (companyId: string): Promise<ShippingRate[]> => {
    const response = await client.get<ShippingRate[]>(`/shipping-companies/${companyId}/rates`);
    return (response.data as any).data || response.data;
  },

  createRate: async (companyId: string, data: Partial<ShippingRate>): Promise<ShippingRate> => {
    const response = await client.post<ShippingRate>(`/shipping-companies/${companyId}/rates`, data);
    return (response.data as any).data || response.data;
  },

  updateRate: async (companyId: string, rateId: string, data: Partial<ShippingRate>): Promise<ShippingRate> => {
    const response = await client.patch<ShippingRate>(`/shipping-companies/${companyId}/rates/${rateId}`, data);
    return (response.data as any).data || response.data;
  },

  // Shipments
  getShipmentForOrder: async (orderId: string): Promise<ShipmentResponse | null> => {
    try {
      const response = await client.get<ShipmentResponse>(`/shipments/order/${orderId}`);
      return (response.data as any).data || response.data || null;
    } catch (e: any) {
      if (e.response?.status === 404) return null;
      throw e;
    }
  },

  createShipment: async (orderId: string, providerId?: string): Promise<any> => {
    const response = await client.post(`/shipments/order/${orderId}`, { providerId });
    return (response.data as any).data || response.data;
  },

  updateShipmentStatus: async (shipmentId: string, status: string): Promise<any> => {
    const response = await client.patch(`/shipments/${shipmentId}/status`, { status });
    return (response.data as any).data || response.data;
  }
});

export const shippingApi = getShippingApi();
