import { ShipmentStatus } from '../enums/shipment-status.enum';

export interface TrackingEvent {
  readonly status: ShipmentStatus;
  readonly timestamp: Date;
  readonly location?: string;
  readonly description: string;
  readonly remarks?: string;
}

export interface TrackingHistory {
  readonly providerShipmentId: string;
  readonly trackingNumber: string;
  readonly currentStatus: ShipmentStatus;
  readonly events: TrackingEvent[];
  readonly lastUpdated: Date;
}

export interface ShipmentTracking {
  readonly shipmentId: string; // AMOS Internal Shipment ID
  readonly trackingUrl: string;
  readonly history: TrackingHistory;
}
