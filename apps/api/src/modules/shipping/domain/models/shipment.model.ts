import { Money, Weight, PackageDimensions } from '../value-objects/shipping-value-objects';
import { Recipient, Sender } from './party.model';
import { ShipmentStatus } from '../enums/shipment-status.enum';

export interface ShipmentItem {
  readonly sku?: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

export interface ShipmentRequest {
  readonly referenceId: string; // Internal AMOS ID
  readonly sender: Sender;
  readonly recipient: Recipient;
  readonly items: ShipmentItem[];
  readonly declaredValue: Money;
  readonly totalWeight?: Weight;
  readonly dimensions?: PackageDimensions;
  readonly isFragile: boolean;
  readonly allowOpenBeforePayment: boolean;
  readonly notes?: string;
}

export interface ShipmentResult {
  readonly providerShipmentId: string;
  readonly providerTrackingNumber: string;
  readonly status: ShipmentStatus;
  readonly estimatedDeliveryDate?: Date;
  readonly shippingCost?: Money;
  readonly originalRequest: ShipmentRequest;
}
