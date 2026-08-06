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


