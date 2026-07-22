export interface ShipmentTrackingInfo {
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

export interface ProviderCapabilities {
  supportsWebhook: boolean;
  supportsCOD: boolean;
  supportsLabelGeneration: boolean;
  tracking: boolean;
  cancellation: boolean;
  pickupScheduling: boolean;
  returnShipments: boolean;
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

export interface ProviderMetadata {
  providerId: string;
  displayName: string;
  country: string;
  logo: string;
  website: string;
  supportedFeatures: string[];
  supportedCountries: string[];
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
   * Cancels the shipment with the provider
   */
  cancelShipment(context: ShippingProviderContext, trackingNumber: string): Promise<boolean>;

  /**
   * Fetches the latest status string
   */
  syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string>;
}
