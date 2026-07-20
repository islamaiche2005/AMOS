export enum ShippingCapability {
  CreateShipment = 'CreateShipment',
  CancelShipment = 'CancelShipment',
  TrackShipment = 'TrackShipment',
  PrintLabel = 'PrintLabel',
  PickupRequest = 'PickupRequest',
  EstimatePrice = 'EstimatePrice',
  GetCities = 'GetCities',
  GetOffices = 'GetOffices',
}

export interface EngineCapabilities {
  readonly supported: ShippingCapability[];
  hasCapability(capability: ShippingCapability): boolean;
}

export interface ShippingEngineMetadata {
  name: string;
  logo?: string;
  trackingUrl?: string;
  engineVersion: string;
  capabilities: ShippingCapability[];
}

export interface ShippingEngineConfiguration {
  engineCode: string;
  courierCode: string;
  baseUrl: string;
  authentication: Record<string, string>;
  timeout: number;
  capabilities: string[];
}
