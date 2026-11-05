export interface ShipmentTrackingInfo {
  providerShipmentId?: string;
  trackingNumber: string;
  labelUrl?: string;
  status: string;
}

export interface ShipmentDetails {
  trackingNumber: string;
  status: string;
  history: Array<{ status: string; date: Date; location?: string }>;
}

export interface CreateShipmentPayload {
  orderId: string;
  recipientName: string;
  phone: string;
  address: string;
  wilaya: string;
  commune: string;
  isCod: boolean;
  codAmount: number;
  packages: Array<{ weight?: number; length?: number; width?: number; height?: number }>;
}

export type CourierDeliveryMode = 'HOME' | 'STOP_DESK';

export interface NormalizedCourierShipmentRequest extends CreateShipmentPayload {
  tenantId: string;
  storeId: string;
  shipmentId: string;
  idempotencyKey: string;
  currency: string;
  deliveryMode: CourierDeliveryMode;
  secondaryPhone?: string;
  warehouse: { id: string; code: string; name: string };
  courierAccountId: string;
  items: Array<{ sku?: string; name: string; quantity: number }>;
}

export interface ProviderCapabilities {
  supportsWebhook: boolean;
  supportsCOD: boolean;
  supportsLabelGeneration: boolean;
  tracking: boolean;
  cancellation: boolean;
  pickupScheduling: boolean;
  returnShipments: boolean;
}

export const COURIER_CAPABILITIES = [
  'TEST_CREDENTIALS',
  'QUOTE_RATES',
  'CREATE_SHIPMENT',
  'TRACK_SHIPMENT',
  'CANCEL_SHIPMENT',
  'UPDATE_SHIPMENT',
  'GET_LABEL',
  'HOME_DELIVERY',
  'STOP_DESK',
  'LOCATIONS',
  'WEBHOOKS',
] as const;

export type CourierCapability = (typeof COURIER_CAPABILITIES)[number];

export type ProviderVerificationStatus =
  | 'VERIFIED_INTERNAL'
  | 'UNVERIFIED_EXTERNAL'
  | 'VERIFIED_OFFICIAL';

export interface CourierCredentialFieldDefinition {
  key: string;
  label: string;
  required: boolean;
  secret: boolean;
}

export interface CourierProviderProfile {
  code: string;
  displayName: string;
  verificationStatus: ProviderVerificationStatus;
  adapterAvailable: boolean;
  capabilities: readonly CourierCapability[];
  credentialFields: readonly CourierCredentialFieldDefinition[];
}

export enum ProviderStatus {
  HEALTHY = 'HEALTHY',
  DEGRADED = 'DEGRADED',
  OFFLINE = 'OFFLINE',
}

export interface ProviderHealthCheck {
  status: ProviderStatus;
  latency: number;
  lastCheck: Date;
  version?: string;
}

export enum ShippingEngine {
  MOCK = 'MOCK',
  ECOTRACK = 'ECOTRACK',
  YALIDINE = 'YALIDINE',
  ZREXPRESS = 'ZREXPRESS',
  NOEST = 'NOEST',
  MAYSTRO = 'MAYSTRO',
}

export interface ShippingCompany {
  id: string;
  name: string;
  engine: ShippingEngine;
  logo: string;
  enabled: boolean;
  defaultApiUrl: string;
}

export interface ProviderMetadata {
  name: string;
  displayName: string;
  supportedFeatures: string[];
  requiredCredentials: string[];
  supportsWebhook: boolean;
  supportsLabel: boolean;
  supportsPriceCalculation: boolean;
  supportsPickupPoints: boolean;
}

export interface ProviderConfiguration {
  isProduction: boolean;
  apiKey: string;
  apiSecret?: string;
  baseUrl?: string;
}

export interface ShippingProviderContext {
  tenantId: string;
  environment: 'SANDBOX' | 'PRODUCTION';
  configuration: ProviderConfiguration;
  credentials: Record<string, string>;
}

export interface ShippingProvider {
  /**
   * The unique identifier for this provider plugin (e.g., 'YALIDINE', 'MOCK')
   */
  readonly providerId: string;

  /**
   * Metadata describing the provider
   */
  readonly metadata: ProviderMetadata;

  /**
   * Static capabilities of the provider
   */
  readonly capabilities: ProviderCapabilities;

  /**
   * Validates if the provided credentials in the context are correct
   */
  validateCredentials(context: ShippingProviderContext): Promise<boolean>;

  /**
   * Checks the health and latency of the provider API
   */
  healthCheck(context: ShippingProviderContext): Promise<ProviderHealthCheck>;

  /**
   * Creates a shipment in the provider's system
   */
  createShipment(context: ShippingProviderContext, payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo>;

  /**
   * Fetches real-time shipment details
   */
  trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails>;

  /**
   * Gets full shipment data
   */
  getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any>;

  /**
   * Updates an existing shipment
   */
  updateShipment(context: ShippingProviderContext, trackingNumber: string, payload: any): Promise<any>;

  /**
   * Cancels the shipment with the provider
   */
  cancelShipment(context: ShippingProviderContext, trackingNumber: string): Promise<boolean>;

  /**
   * Prints the label for the shipment
   */
  printLabel(context: ShippingProviderContext, trackingNumber: string): Promise<{ type: string; data: string }>;

  /**
   * Calculates shipping price
   */
  calculatePrice(context: ShippingProviderContext, payload: any): Promise<number>;

  /**
   * Gets supported Wilayas
   */
  getWilayas(context: ShippingProviderContext): Promise<any[]>;

  /**
   * Gets supported Communes
   */
  getCommunes(context: ShippingProviderContext, wilayaId: string): Promise<any[]>;

  /**
   * Gets pickup offices (StopDesk)
   */
  getOffices(context: ShippingProviderContext, communeId?: string): Promise<any[]>;

  /**
   * Verifies webhook payload signature
   */
  verifyWebhookSignature(context: ShippingProviderContext, payload: any, signature: string): Promise<boolean>;

  /**
   * Fetches the latest status string
   */
  syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string>;

  /** Explicit provider-owned raw-status mapping. Unknown values return null. */
  normalizeStatus?(rawStatus: string): string | null;
}

