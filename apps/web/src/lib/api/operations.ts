import { apiClient } from '../api-client';
import {
  ConfirmationQueueParams,
  ConfirmationAssignee,
  ConfirmationAttemptChannel,
  ConfirmationAttemptOutcome,
  ConfirmationWorkItem,
  FulfillmentQueueParams,
  FulfillmentWorkItem,
  QueueResponse,
  ShipmentOperationsItem,
  ShipmentQueueParams,
  EligibleCourierAccount,
  ShipmentHandoffResult,
} from '@/types/operations';

export const confirmationCenterApi = {
  list: async (storeId: string, params: ConfirmationQueueParams = {}) => {
    const response = await apiClient.get<QueueResponse<ConfirmationWorkItem>>(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}`,
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, orderId: string) => {
    const response = await apiClient.get<ConfirmationWorkItem>(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}`,
    );
    return response.data;
  },
  assignees: async (storeId: string) => {
    const response = await apiClient.get<ConfirmationAssignee[]>(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/assignees`,
    );
    return response.data;
  },
  assign: async (storeId: string, orderId: string, assigneeId: string) => {
    const response = await apiClient.post(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/assign`,
      { assigneeId },
    );
    return response.data;
  },
  recordAttempt: async (
    storeId: string,
    orderId: string,
    input: { outcome: ConfirmationAttemptOutcome; channel: ConfirmationAttemptChannel; notes?: string },
  ) => {
    const response = await apiClient.post(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/attempts`,
      input,
    );
    return response.data;
  },
  transition: async (
    storeId: string,
    orderId: string,
    input: { to: string; notes?: string; reason?: string },
  ) => {
    const response = await apiClient.post(
      `/confirmation-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/transition`,
      input,
    );
    return response.data;
  },
};

export const fulfillmentCenterApi = {
  list: async (storeId: string, params: FulfillmentQueueParams = {}) => {
    const response = await apiClient.get<QueueResponse<FulfillmentWorkItem>>(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}`,
      { params },
    );
    return response.data;
  },
  detail: async (storeId: string, orderId: string) => {
    const response = await apiClient.get<FulfillmentWorkItem>(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}`,
    );
    return response.data;
  },
  initialize: async (storeId: string, orderId: string) => {
    const response = await apiClient.post(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/initialize`,
    );
    return response.data;
  },
  pick: async (
    storeId: string,
    orderId: string,
    items: Array<{ orderItemId: string; quantity: number; operationalNote?: string }>,
  ) => {
    const response = await apiClient.post(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/pick`,
      { items },
    );
    return response.data;
  },
  pack: async (
    storeId: string,
    orderId: string,
    items: Array<{ orderItemId: string; quantity: number; operationalNote?: string }>,
  ) => {
    const response = await apiClient.post(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/pack`,
      { items },
    );
    return response.data;
  },
  shortage: async (
    storeId: string,
    orderId: string,
    input: {
      orderItemId: string;
      shortageQuantity: number;
      shortageReason?: string;
      operationalNote?: string;
    },
  ) => {
    const response = await apiClient.post(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/shortage`,
      input,
    );
    return response.data;
  },
  transition: async (storeId: string, orderId: string, to: string) => {
    const response = await apiClient.post(
      `/fulfillment-center/stores/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/transition`,
      { to },
    );
    return response.data;
  },
};

export const shipmentOperationsApi = {
  list: async (storeId: string, params: ShipmentQueueParams = {}) => {
    const response = await apiClient.get<QueueResponse<ShipmentOperationsItem>>(
      `/stores/${encodeURIComponent(storeId)}/shipments`,
      { params },
    );
    return response.data;
  },
  eligibleAccounts: async (storeId: string, warehouseId: string) => {
    const response = await apiClient.get<EligibleCourierAccount[]>(
      `/stores/${encodeURIComponent(storeId)}/shipments/courier-accounts`,
      { params: { warehouseId } },
    );
    return response.data;
  },
  handoff: async (storeId: string, orderId: string, courierAccountId: string) => {
    const response = await apiClient.post<ShipmentHandoffResult>(
      `/stores/${encodeURIComponent(storeId)}/shipments/handoff`,
      { orderId, courierAccountId },
    );
    return response.data;
  },
  sync: async (storeId: string, shipmentId: string) => {
    const response = await apiClient.post<ShipmentHandoffResult>(
      `/stores/${encodeURIComponent(storeId)}/shipments/${encodeURIComponent(shipmentId)}/sync`,
    );
    return response.data;
  },
};
