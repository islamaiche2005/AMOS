import {
  CreateShipmentRequest,
  CreateShipmentResponse,
  TrackingResponse,
  LabelResponse,
  PickupRequest,
  PickupResponse,
  RateRequest,
  RateResponse,
} from '../dto/shipping-provider.dto';

export interface ShippingProviderDriver {
  createShipment(
    request: CreateShipmentRequest,
  ): Promise<CreateShipmentResponse>;
  cancelShipment(providerShipmentId: string): Promise<boolean>;
  trackShipment(providerTrackingNumber: string): Promise<TrackingResponse[]>;
  generateLabel(providerShipmentId: string): Promise<LabelResponse>;
  schedulePickup(request: PickupRequest): Promise<PickupResponse>;
  calculateRates(request: RateRequest): Promise<RateResponse>;
}
