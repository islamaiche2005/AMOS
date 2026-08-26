import { apiClient as api } from '../api-client';
import { PaginatedData } from '../server-api';

export interface ReturnOperationsListItem {
  id: string;
  status: string;
  reason: string | null;
  order: { id: string; reference: string; state: string };
  customer: { name: string | null; maskedPhone: string | null };
  shipment: { id: string; canonicalStatus: string } | null;
  warehouse: { id: string; name: string; code: string } | null;
  quantities: { total: number; sellable: number; damaged: number; pendingInspection: number };
  receivedAt: string | null;
  inspectedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnOperationsDetail {
  id: string;
  status: string;
  reason: string | null;
  order: { id: string; reference: string; state: string; currency: string; createdAt: string };
  customer: {
    name: string | null;
    maskedPhone: string | null;
    location: {
      wilaya: { code: string; nameAr: string; nameFr: string } | null;
      commune: string | null;
    };
  };
  shipment: {
    id: string;
    state: string;
    trackingNumber: string | null;
    providerEvidenceAt: string | null;
  } | null;
  cod: { state: string; unaffectedByReturnState: true } | null;
  warehouse: { id: string; name: string; code: string } | null;
  items: Array<{
    id: string;
    orderItemId: string;
    variantId: string;
    quantity: number;
    disposition: 'RESTOCK' | 'DAMAGED' | null;
    snapshot: {
      productName: string;
      variantName: string | null;
      selectedAttributes: Array<Record<string, unknown>>;
      sku: string | null;
      orderedQuantity: number;
      unitPrice: number;
      lineTotal: number;
      currency: string;
    };
  }>;
  quantities: { total: number; sellable: number; damaged: number; pendingInspection: number };
  timeline: Array<{
    id: string;
    kind: 'STATE' | 'INVENTORY';
    eventType: string;
    previousState?: string | null;
    newState?: string | null;
    quantity?: number;
    reason?: string | null;
    occurredAt: string;
  }>;
  receivedAt: string | null;
  inspectedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnOperationsParams {
  page?: number;
  limit?: number;
  status?: string;
  warehouseId?: string;
  orderReference?: string;
  received?: boolean;
  inspectionPending?: boolean;
}

const base = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/returns`;

export const returnOperationsApi = {
  list: async (storeId: string, params: ReturnOperationsParams = {}) => {
    const response = await api.get<PaginatedData<ReturnOperationsListItem>>(base(storeId), { params });
    return response.data;
  },
  detail: async (storeId: string, returnId: string) => {
    const response = await api.get<ReturnOperationsDetail>(
      `${base(storeId)}/${encodeURIComponent(returnId)}`,
    );
    return response.data;
  },
  markInTransit: async (storeId: string, returnId: string, note?: string) => {
    const response = await api.post(`${base(storeId)}/${encodeURIComponent(returnId)}/transit`, {
      note: note || undefined,
    });
    return response.data;
  },
  receive: async (
    storeId: string,
    returnId: string,
    input: { warehouseId: string; items: Array<{ returnItemId: string; quantity: number }>; note?: string },
  ) => {
    const response = await api.post(`${base(storeId)}/${encodeURIComponent(returnId)}/receive`, input);
    return response.data;
  },
  inspect: async (
    storeId: string,
    returnId: string,
    input: { items: Array<{ returnItemId: string; disposition: 'RESTOCK' | 'DAMAGED' }>; note?: string },
  ) => {
    const response = await api.post(`${base(storeId)}/${encodeURIComponent(returnId)}/inspect`, input);
    return response.data;
  },
  close: async (storeId: string, returnId: string, note?: string) => {
    const response = await api.post(`${base(storeId)}/${encodeURIComponent(returnId)}/close`, {
      note: note || undefined,
    });
    return response.data;
  },
};
