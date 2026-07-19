export interface ShippingProviderCapabilities {
  supportsCOD: boolean;
  supportsInsurance: boolean;
  supportsInternational: boolean;
  supportsBulkPickup: boolean;
  supportsReverseLogistics: boolean;
  supportsQRCode: boolean;
  supportsExpress: boolean;
  supportsScheduledDelivery: boolean;
  supportsMultiPackage: boolean;
  supportsTrackingWebhook: boolean;
  supportsLabelGeneration: boolean;
}

export interface ShippingProviderAdapter {
  getCapabilities(): Promise<Partial<ShippingProviderCapabilities>>;
  createShipment(shipment: any): Promise<any>;
  cancelShipment(shipmentId: string): Promise<any>;
  generateLabel(shipmentId: string): Promise<any>;
  trackShipment(shipmentId: string): Promise<any>;
  schedulePickup(manifestId: string): Promise<any>;
  calculateCapabilities(): Promise<Partial<ShippingProviderCapabilities>>;
  healthCheck(): Promise<boolean>;
}
