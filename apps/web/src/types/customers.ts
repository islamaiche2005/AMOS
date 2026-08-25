export interface CustomerResponseDto {
  id: string;
  tenantId: string;
  status: 'ACTIVE' | 'INACTIVE';
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phonePrimary: string;
  phoneSecondary?: string | null;
  totalSpent: number;
  orderCount: number;
  successfulOrders: number;
  returnedOrders: number;
  cancelledOrders: number;
  deliveryRate: number;
  lastOrderAt?: string | null;
  createdAt: string;
  updatedAt: string;
  addresses?: CustomerAddressDto[];
}

export interface CustomerAddressDto {
  id: string;
  label?: string | null;
  recipientName: string;
  phone?: string | null;
  address: string;
  wilayaId: string;
}

export interface ListCustomersParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CustomerOperationsListItem {
  id: string;
  name: string;
  primaryPhone: string;
  secondaryPhone: string | null;
  orderCount: number;
  customerSince: string;
  latestOrder: null | {
    id: string;
    reference: string;
    state: string;
    total: number;
    currency: string;
    createdAt: string;
  };
  location: null | {
    wilaya: { id: string; code: number; nameAr: string; nameFr: string };
    commune: string | null;
  };
}

export interface CustomerOperationsProfile {
  identity: {
    id: string;
    name: string;
    primaryPhone: string;
    secondaryPhone: string | null;
    customerSince: string;
  };
  addresses: Array<{
    address: string;
    commune: string | null;
    wilaya: { id: string; code: number; nameAr: string; nameFr: string };
    lastUsedAt: string;
  }>;
  commerce: {
    totalOrders: number;
    confirmedOrders: number;
    deliveredOrders: number;
    returnedOrders: number;
    cancelledOrders: number;
    historicalOrderValue: number;
    firstOrderAt: string | null;
    lastOrderAt: string | null;
  };
  operations: {
    confirmationAttempts: number;
    confirmation: ReliabilityMetric;
    delivery: ReliabilityMetric;
    cod: {
      terminalSample: number;
      settledCount: number;
      settlementRatio: number | null;
      minimumSample: number;
    };
  };
  duplicateReview: {
    flagged: boolean;
    truncated: boolean;
    autoMerge: false;
    candidates: Array<{
      id: string;
      name: string;
      phoneEnding: string;
      reason: 'NORMALIZED_PHONE_OVERLAP';
    }>;
  };
  notes: null;
  risk: null;
}

export interface ReliabilityMetric {
  terminalSample: number;
  successRatio: number | null;
  minimumSample: number;
}

export interface CustomerOrderHistoryItem {
  id: string;
  reference: string;
  createdAt: string;
  commerceState: string;
  totals: {
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    currency: string;
  };
  commercialSnapshot: {
    discount: Record<string, unknown> | null;
    shipping: Record<string, unknown> | null;
    items: Array<{
      id: string;
      productName: string;
      variantName: string | null;
      selectedAttributes: Array<{ attributeName: string; value: string }>;
      sku: string | null;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
      currency: string;
    }>;
  };
  confirmation: null | { state: string; attemptCount: number; lastAttemptAt: string | null };
  fulfillmentState: string | null;
  shipmentState: string | null;
  returnState: string | null;
  codState: string | null;
}

export interface CustomerOperationsParams {
  page?: number;
  limit?: number;
  search?: string;
  wilayaId?: string;
  activityFrom?: string;
  activityTo?: string;
}

export interface CustomerOperationsPage<T> {
  items: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}
