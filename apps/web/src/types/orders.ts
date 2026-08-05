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
}

export interface OrderCustomerResponseDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export interface OrderResponseDto {
  id: string;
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
}

export interface OrderQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}
