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

export interface ShippingProvider {
  /**
   * The unique identifier for this provider plugin (e.g., 'YALIDINE', 'MOCK')
   */
  readonly providerId: string;

  /**
   * Creates a shipment in the provider's system
   */
  createShipment(payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo>;

  /**
   * Fetches real-time shipment details
   */
  getShipment(trackingNumber: string): Promise<ShipmentDetails>;

  /**
   * Cancels the shipment with the provider
   */
  cancelShipment(trackingNumber: string): Promise<boolean>;

  /**
   * Fetches the latest status string
   */
  refreshStatus(trackingNumber: string): Promise<string>;
}
