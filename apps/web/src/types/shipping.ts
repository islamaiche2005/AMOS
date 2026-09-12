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

export type CourierCapability =
  | 'TEST_CREDENTIALS'
  | 'QUOTE_RATES'
  | 'CREATE_SHIPMENT'
  | 'TRACK_SHIPMENT'
  | 'CANCEL_SHIPMENT'
  | 'UPDATE_SHIPMENT'
  | 'GET_LABEL'
  | 'HOME_DELIVERY'
  | 'STOP_DESK'
  | 'LOCATIONS'
  | 'WEBHOOKS';

export type CourierProviderVerification =
  | 'VERIFIED_INTERNAL'
  | 'UNVERIFIED_EXTERNAL'
  | 'VERIFIED_OFFICIAL';

export interface CourierCredentialField {
  key: string;
  label: string;
  required: boolean;
  secret: boolean;
}

export interface CourierProviderProfile {
  code: string;
  displayName: string;
  verificationStatus: CourierProviderVerification;
  adapterAvailable: boolean;
  capabilities: CourierCapability[];
  credentialFields: CourierCredentialField[];
  persistedProviderId: string | null;
  enabledForStore: boolean;
  accountCreationAllowed: boolean;
  handoffAvailable: boolean;
  locationMapping: { status: 'PRISMA_GATE_REQUIRED'; mapped: number; source: null };
  deskMapping: { status: 'PRISMA_GATE_REQUIRED'; mapped: number; source: null };
}

export interface CourierAccount {
  id: string;
  storeId: string;
  name: string;
  enabled: boolean;
  configured: boolean;
  configurationStatus:
    | 'CONFIGURED'
    | 'UNCONFIGURED'
    | 'UNAVAILABLE_ADAPTER'
    | 'UNVERIFIED_EXTERNAL';
  providerEnabledForStore: boolean;
  handoffEligible: boolean;
  provider: {
    id: string;
    code: string;
    name: string;
    displayName: string;
    verificationStatus: CourierProviderVerification;
    adapterAvailable: boolean;
    capabilities: CourierCapability[];
    credentialFields: CourierCredentialField[];
  };
  warehouse: { id: string; name: string; code: string; isActive: boolean } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourierAccountInput {
  providerCode: string;
  warehouseId: string;
  name: string;
  enabled: boolean;
  credentials?: Record<string, string>;
}

export interface CourierCredentialTestResult {
  ok: boolean;
  providerCode: string;
  status: 'CONFIGURED';
  checkedAt: string;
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
