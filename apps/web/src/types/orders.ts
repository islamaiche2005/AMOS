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
