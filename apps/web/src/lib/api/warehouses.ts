import { apiClient } from '../api-client';

export interface WarehouseAddress {
  wilaya?: string;
  commune?: string;
  addressLine?: string;
}

export interface WarehouseTotals {
  inventoryItems: number;
  onHand: number;
  reserved: number;
  available: number;
  damaged: number;
  returnedInspectionPending: number;
  lowStockItems: number;
}

export interface WarehouseOperationsRecord {
  id: string;
  storeId: string;
  name: string;
  code: string;
  type: string;
  operationalStatus: string;
  description: string | null;
  address: WarehouseAddress | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  totals: WarehouseTotals;
}

export interface WarehouseInput {
  name: string;
  code: string;
  description?: string;
  address?: WarehouseAddress;
  isActive?: boolean;
}

export interface WarehouseListResponse {
  items: WarehouseOperationsRecord[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const base = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/warehouses`;

export const warehousesApi = {
  list: async (
    storeId: string,
    params: { page?: number; limit?: number; search?: string; active?: boolean } = {},
  ) => {
    const response = await apiClient.get<WarehouseListResponse>(base(storeId), { params });
    return response.data;
  },
  detail: async (storeId: string, warehouseId: string) => {
    const response = await apiClient.get<WarehouseOperationsRecord>(
      `${base(storeId)}/${encodeURIComponent(warehouseId)}`,
    );
    return response.data;
  },
  create: async (storeId: string, input: WarehouseInput) => {
    const response = await apiClient.post<WarehouseOperationsRecord>(base(storeId), input);
    return response.data;
  },
  update: async (storeId: string, warehouseId: string, input: Partial<WarehouseInput>) => {
    const response = await apiClient.patch<WarehouseOperationsRecord>(
      `${base(storeId)}/${encodeURIComponent(warehouseId)}`,
      input,
    );
    return response.data;
  },
};
