export interface ShippingEngineMetadata {
  name: string;
  logo?: string;
  trackingUrl?: string;
  engineVersion: string;
}

export interface ShippingEngineConfiguration {
  engineCode: string;
  courierCode: string;
  baseUrl: string;
  authentication: Record<string, string>;
  timeout: number;
  capabilities: string[];
}
