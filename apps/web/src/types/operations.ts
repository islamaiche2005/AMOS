export interface OperationsPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ConfirmationWorkItem {
  order: {
    id: string;
    orderNumber: string;
    createdAt: string;
    status: string;
  };
  confirmationState: string;
  customer: {
    id: string | null;
    name: string | null;
    phone: string | null;
    secondaryPhone: string | null;
  };
  delivery: {
    wilaya: { id: string; code: string; nameAr: string; nameFr: string } | null;
    commune: string | null;
    address: string | null;
    mode: 'HOME' | 'STOP_DESK';
    customerNote: string | null;
  };
  commercial: {
    items: Array<{
      productId?: string | null;
      productVariantId?: string | null;
      productName: string;
      variantName?: string | null;
      quantity: number;
      unitPrice: number | string;
      totalPrice: number | string;
      currency: string;
    }>;
    subtotal: number | string;
    shipping: number | string;
    total: number | string;
    currency: string;
  };
  operational: {
    assignee: { membershipId: string; userId: string; name: string } | null;
    attemptCount: number;
    lastAttemptAt: string | null;
    lastAttemptOutcome: string | null;
    noteSummary: string | null;
  };
  attempts?: Array<{
    id: string;
    outcome: string;
    channel: string;
    notes?: string | null;
    occurredAt: string;
  }>;
  notes?: Array<{ id: string; content: string; createdAt: string }>;
}

export interface ConfirmationAssignee {
  membershipId: string;
  userId: string;
  name: string;
}

export type ConfirmationAttemptOutcome =
  | 'ANSWERED'
  | 'NO_ANSWER'
  | 'BUSY'
  | 'UNREACHABLE'
  | 'CALLBACK_REQUESTED';

export type ConfirmationAttemptChannel = 'PHONE' | 'MANUAL';

export interface FulfillmentWorkItemLine {
  orderItemId: string;
  productId?: string | null;
  productVariantId?: string | null;
  productName: string;
  variantName?: string | null;
  sku?: string | null;
  orderedQuantity: number;
  reservedQuantity: number;
  pickedQuantity: number;
  packedQuantity: number;
  shortageQuantity: number;
  shortageReason?: string | null;
  operationalNote?: string | null;
  inventory: {
    id: string;
    warehouseId: string;
    onHand: number;
    reserved: number;
    available: number;
  } | null;
  reservation: {
    id: string;
    status: string;
    quantity: number;
    expiresAt?: string | null;
  } | null;
  timestamps: {
    pickedAt?: string | null;
    packedAt?: string | null;
    shortageReportedAt?: string | null;
    updatedAt?: string | null;
  };
}

export interface FulfillmentWorkItem {
  order: {
    orderId: string;
    reference: string;
    createdAt: string;
    confirmationState: string | null;
    fulfillmentState: string;
  };
  delivery: {
    mode: string | null;
    wilayaId: string | null;
    communeId: string | null;
  };
  warehouse: { id: string; name: string; code: string } | null;
  items: FulfillmentWorkItemLine[];
  operational: {
    initialized: boolean;
    hasShortage: boolean;
    readyForShipment: boolean;
    latestActivityAt: string | null;
  };
}

export interface QueueResponse<T> {
  items: T[];
  meta: OperationsPaginationMeta;
}

export interface ConfirmationQueueParams {
  page?: number;
  limit?: number;
  state?: string;
  search?: string;
}

export interface FulfillmentQueueParams {
  page?: number;
  limit?: number;
  state?: string;
  search?: string;
  shortage?: boolean;
  ready?: boolean;
}

export interface ShipmentOperationsItem {
  id: string;
  reference: string;
  state: string;
  provider: { id: string; code: string; name: string } | null;
  providerShipmentId: string | null;
  trackingNumber: string | null;
  order: { id: string; reference: string };
  fulfillment: { state: string | null; readyForShipment: boolean };
  warehouse: { id: string; name: string; code: string };
  createdAt: string;
  updatedAt: string;
}

export interface EligibleCourierAccount {
  id: string;
  name: string;
  warehouseId: string;
  provider: { id: string; code: string; name: string };
  capabilities: string[];
  deliveryModes: Array<'HOME' | 'STOP_DESK'>;
}

export interface ShipmentHandoffResult {
  id: string;
  order: { id: string; reference: string };
  provider: { id: string; code: string; name: string } | null;
  courierAccount: { id: string; name: string } | null;
  providerShipmentId: string | null;
  trackingNumber: string | null;
  state: string;
  submission: {
    status: string;
    attempts: number;
    maxAttempts: number;
    nextRetryAt: string | null;
  } | null;
  reused: boolean;
}

export interface ShipmentQueueParams {
  page?: number;
  limit?: number;
  status?: string;
  provider?: string;
  orderReference?: string;
  tracking?: string;
  createdFrom?: string;
  createdTo?: string;
}
