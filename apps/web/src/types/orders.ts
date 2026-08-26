import { OrderStatus } from '@amos/shared';

export interface OrderItemResponseDto {
  id: string;
  orderId: string;
  productId?: string;
  productVariantId?: string;
  productName: string;
  variantName?: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  currency: string;
}

export interface OrderAddressResponseDto {
  id: string;
  customerName: string;
  customerPhone: string;
  address?: string;
  wilayaId?: string;
  communeId?: string;
  deliveryInstructions?: string;
  wilaya?: {
    id: string;
    code: string;
    nameAr: string;
    nameFr: string;
  } | null;
}

export interface OrderCustomerResponseDto {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  /** Legacy frontend alias retained for older detail components. */
  phone?: string | null;
  phonePrimary?: string | null;
  phoneSecondary?: string | null;
}

export interface OrderResponseDto {
  id: string;
  storeId: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: string;
  
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  total: number;
  currency: string;

  createdAt: string;
  updatedAt: string;

  items: OrderItemResponseDto[];
  address?: OrderAddressResponseDto;
  customer?: OrderCustomerResponseDto;
  confirmation?: { status: string } | null;
  fulfillment?: { status: string } | null;
}

export interface OrderQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  storeId?: string;
}

export interface OrderOperationalDetail {
  order: {
    id: string;
    storeId: string;
    reference: string;
    createdAt: string;
    updatedAt: string;
    currency: string;
    subtotal: number;
    shipping: number;
    total: number;
  };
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
    mode: 'HOME' | 'STOP_DESK' | null;
  };
  items: Array<{
    id: string;
    productId: string | null;
    productVariantId: string | null;
    productName: string;
    variantName: string | null;
    sku: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    currency: string;
  }>;
  operational: {
    commerceState: string;
    confirmationState: string | null;
    fulfillmentState: string | null;
    warehouse: { id: string; name: string; code: string } | null;
  };
  shipment: {
    id: string;
    state: string;
    provider: { id: string; code: string; name: string } | null;
    trackingNumber: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  returns: Array<{
    id: string;
    state: string;
    reason: string | null;
    warehouse: { id: string; name: string; code: string } | null;
    receivedAt: string | null;
    inspectedAt: string | null;
    closedAt: string | null;
    createdAt: string;
    items: Array<{
      id: string;
      orderItemId: string;
      quantity: number;
      disposition: string | null;
      snapshot: {
        productName: string;
        variantName: string | null;
        selectedAttributes: Array<Record<string, unknown>>;
        sku: string | null;
      };
    }>;
  }>;
}
