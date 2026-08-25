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

export interface InventoryOperationsItem {
  id: string;
  warehouse: { id: string; name: string; code: string; isActive: boolean; operationalStatus: string };
  product: { id: string; name: string };
  variant: { id: string; name: string; sku: string | null; barcode: string | null };
  stock: {
    onHand: number;
    reserved: number;
    allocated: number;
    available: number;
    picked: number;
    packed: number;
    shortage: number;
    damaged: number;
    returnedInspectionPending: number;
    incoming: number;
    inTransit: number;
  };
  reservations: {
    activeCount: number;
    oldestAt: string | null;
    items?: Array<{
      id: string;
      quantity: number;
      referenceType: string;
      referenceId: string;
      status: string;
      expiresAt: string | null;
      createdAt: string;
    }>;
    truncated?: boolean;
  };
  threshold: { minimum: number; reorderPoint: number; maximum: number | null };
  status: string;
  lastMovementAt: string | null;
  updatedAt: string;
}

export interface InventoryWarehouseSummary {
  id: string;
  name: string;
  code: string;
  type: string;
  operationalStatus: string;
  isActive: boolean;
  isDefault: boolean;
  updatedAt: string;
  totals: {
    inventoryItems: number;
    onHand: number;
    reserved: number;
    available: number;
    damaged: number;
    returnedInspectionPending: number;
    lowStockItems: number;
  };
}

export interface InventoryOperationsMovement {
  id: string;
  type: string;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string | null;
  referenceType: string;
  referenceId: string | null;
  notes: string | null;
  timestamp: string;
  actorName: string | null;
}

export interface InventoryOperationsParams {
  page?: number;
  limit?: number;
  search?: string;
  warehouseId?: string;
  status?: string;
  lowStock?: boolean;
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

const storeInventoryBase = (storeId: string) =>
  `/stores/${encodeURIComponent(storeId)}/inventory`;

export const inventoryOperationsApi = {
  list: async (storeId: string, params: InventoryOperationsParams = {}) => {
    const response = await api.get<PaginatedData<InventoryOperationsItem>>(
      storeInventoryBase(storeId),
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, inventoryId: string) => {
    const response = await api.get<InventoryOperationsItem>(
      `${storeInventoryBase(storeId)}/${encodeURIComponent(inventoryId)}`,
    );
    return response.data;
  },
  movements: async (storeId: string, inventoryId: string, params: { page?: number; limit?: number } = {}) => {
    const response = await api.get<PaginatedData<InventoryOperationsMovement>>(
      `${storeInventoryBase(storeId)}/${encodeURIComponent(inventoryId)}/movements`,
      { params },
    );
    return response.data;
  },
  warehouses: async (storeId: string, params: { page?: number; limit?: number; active?: boolean } = {}) => {
    const response = await api.get<PaginatedData<InventoryWarehouseSummary>>(
      `${storeInventoryBase(storeId)}/warehouses`,
      { params },
    );
    return response.data;
  },
  receive: async (storeId: string, input: {
    warehouseId: string;
    productVariantId: string;
    quantity: number;
    reference?: string;
    note?: string;
  }) => {
    const response = await api.post(`${storeInventoryBase(storeId)}/receipts`, input);
    return response.data;
  },
  adjust: async (storeId: string, inventoryId: string, input: {
    quantityChange: number;
    reason: 'CYCLE_COUNT' | 'SHRINKAGE' | 'FOUND' | 'EXPIRED';
    note?: string;
  }) => {
    const response = await api.post(
      `${storeInventoryBase(storeId)}/${encodeURIComponent(inventoryId)}/adjustments`,
      input,
    );
    return response.data;
  },
  transfer: async (storeId: string, input: {
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    productVariantId: string;
    quantity: number;
    reference?: string;
    note?: string;
  }) => {
    const response = await api.post(`${storeInventoryBase(storeId)}/transfers`, input);
    return response.data;
  },
};
