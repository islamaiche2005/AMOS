export interface ShippingCompany {
  id: string;
  storeId: string;
  shippingProviderId: string;
  code: string;
  providerName: string;
  logoUrl?: string | null;
  displayName: string;
  isActive: boolean;
  isDefault: boolean;
  settings?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingRate {
  id: string;
  storeId: string;
  storeShippingProviderId: string;
  wilayaId: string;
  wilaya?: { id: string; code: number; nameAr: string; nameFr: string; nameEn: string };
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
