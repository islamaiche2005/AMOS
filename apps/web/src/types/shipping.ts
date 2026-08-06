export interface ShippingCompany {
  id: string;
  storeId: string;
  shippingProviderId: string;
  displayName: string;
  isActive: boolean;
  settings?: any;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingRate {
  id: string;
  storeShippingProviderId: string;
  wilayaId: string;
  homeDeliveryPrice: number;
  officeDeliveryPrice: number;
  homeDeliveryEnabled: boolean;
  officeDeliveryEnabled: boolean;
}

export interface ShipmentResponse {
  id: string;
  company: string;
  trackingNumber: string;
  status: string;
  cost: number;
  createdAt: string;
  updatedAt: string;
}

export const SHIPMENT_STATUSES = [
  'PENDING',
  'CREATED',
  'WAITING_PICKUP',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'RETURNED',
  'CANCELLED'
] as const;
