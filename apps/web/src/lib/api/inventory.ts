import { apiClient as api } from '../api-client';
import { PaginatedData } from '../server-api';

export interface InventoryItem {
  id: string;
  tenantId: string;
  warehouseId: string;
  warehouseName: string;
  variantId: string;
  productName: string;
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  minStockLevel: number;
  status: string;
  lastMovementAt: string | null;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  tenantId: string;
  inventoryId: string;
  type: string;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  referenceType: string;
  referenceId: string | null;
  actorId: string | null;
  actorName: string | null;
  timestamp: string;
}

export interface GetInventoryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}

export const inventoryApi = {
  getInventoryList: async (params: GetInventoryParams = {}): Promise<PaginatedData<InventoryItem>> => {
    const response = await api.get('/inventory', { params });
    return response.data;
  },

  getInventoryMovements: async (id: string, params: { page?: number; limit?: number } = {}): Promise<PaginatedData<InventoryMovement>> => {
    const response = await api.get(`/inventory/${id}/movements`, { params });
    return response.data;
  },

  getInventoryDetails: async (id: string): Promise<{ data: any }> => {
    const response = await api.get(`/inventory/${id}`);
    return response.data;
  },

  adjustStock: async (id: string, payload: { quantityChange: number; reason: string; note?: string }): Promise<{ data: any }> => {
    const response = await api.post(`/inventory/${id}/adjust`, payload);
    return response.data;
  }
};
