import { apiClient as defaultClient } from '../api-client';
import { ShippingCompany, ShippingRate, ShipmentResponse } from '../../types/shipping';

export const getShippingApi = (client = defaultClient) => ({
  // Companies
  getCompanies: async (storeId: string): Promise<ShippingCompany[]> => {
    const response = await client.get<ShippingCompany[]>(`/stores/${storeId}/shipping-companies`);
    // AMOS API sometimes wraps arrays in `data` field depending on standard interceptor.
    return (response.data as any).data || response.data;
  },
  
  getCompany: async (storeId: string, id: string): Promise<ShippingCompany> => {
    const response = await client.get<ShippingCompany>(`/stores/${storeId}/shipping-companies/${id}`);
    return (response.data as any).data || response.data;
  },

  createCompany: async (storeId: string, data: Partial<ShippingCompany> & { code: string }): Promise<ShippingCompany> => {
    const response = await client.post<ShippingCompany>(`/stores/${storeId}/shipping-companies`, data);
    return (response.data as any).data || response.data;
  },

  updateCompany: async (storeId: string, id: string, data: Partial<ShippingCompany>): Promise<ShippingCompany> => {
    const response = await client.patch<ShippingCompany>(`/stores/${storeId}/shipping-companies/${id}`, data);
    return (response.data as any).data || response.data;
  },

  deleteCompany: async (storeId: string, id: string): Promise<void> => {
    await client.delete(`/stores/${storeId}/shipping-companies/${id}`);
  },

  // Rates
  getRates: async (storeId: string, companyId: string): Promise<ShippingRate[]> => {
    const response = await client.get<ShippingRate[]>(`/stores/${storeId}/shipping-companies/${companyId}/rates`);
    return (response.data as any).data || response.data;
  },

  createRate: async (storeId: string, companyId: string, data: Partial<ShippingRate>): Promise<ShippingRate> => {
    const response = await client.post<ShippingRate>(`/stores/${storeId}/shipping-companies/${companyId}/rates`, data);
    return (response.data as any).data || response.data;
  },

  updateRate: async (storeId: string, companyId: string, rateId: string, data: Partial<ShippingRate>): Promise<ShippingRate> => {
    const response = await client.patch<ShippingRate>(`/stores/${storeId}/shipping-companies/${companyId}/rates/${rateId}`, data);
    return (response.data as any).data || response.data;
  },

  deleteRate: async (storeId: string, companyId: string, rateId: string): Promise<void> => {
    await client.delete(`/stores/${storeId}/shipping-companies/${companyId}/rates/${rateId}`);
  },

  // Shipments
  getShipmentForOrder: async (storeId: string, orderId: string): Promise<ShipmentResponse | null> => {
    try {
      const response = await client.get<ShipmentResponse>(`/stores/${storeId}/shipments/order/${orderId}`);
      return (response.data as any).data || response.data || null;
    } catch (e: any) {
      if (e.response?.status === 404) return null;
      throw e;
    }
  },

  updateShipmentStatus: async (storeId: string, shipmentId: string, status: string): Promise<unknown> => {
    const response = await client.patch(`/stores/${storeId}/shipments/${shipmentId}/status`, { status });
    return (response.data as any).data || response.data;
  },
});

export const shippingApi = getShippingApi();
