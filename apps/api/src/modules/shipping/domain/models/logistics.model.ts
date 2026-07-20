import { Money } from '../value-objects/shipping-value-objects';
import { ShippingAddress } from './address.model';

export interface ShippingLabel {
  readonly format: 'pdf' | 'png' | 'zpl';
  readonly base64Data: string;
  readonly url?: string;
}

export interface RateQuote {
  readonly baseCost: Money;
  readonly taxes: Money;
  readonly totalCost: Money;
  readonly currency: string;
  readonly estimatedDays: number;
}

export interface PickupRequest {
  readonly pickupAddress: ShippingAddress;
  readonly preferredDate: Date;
  readonly contactName: string;
  readonly contactPhone: string;
  readonly totalPackages: number;
  readonly notes?: string;
}
