import { Injectable } from '@nestjs/common';
import {
  BaseShippingProviderDriver,
  ProviderConfiguration,
} from '../base-shipping-provider.driver';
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
import {
  ECOTRACK_PROVIDER_CODE,
  ECOTRACK_ENDPOINTS,
} from './ecotrack.constants';
import { EcotrackCourierCode } from './ecotrack.types';
import { EcotrackMapper } from './ecotrack.mapper';
import { ShippingProviderAuthStrategy } from '../auth/shipping-auth.strategy';
import { ApiKeyAuthStrategy } from '../auth/strategies/api-key-auth.strategy';

@Injectable()
export class EcotrackProviderDriver extends BaseShippingProviderDriver {
  constructor(config: ProviderConfiguration) {
    super({
      ...config,
      providerCode: ECOTRACK_PROVIDER_CODE,
    });
  }

  protected getAuthStrategy(): ShippingProviderAuthStrategy {
    return new ApiKeyAuthStrategy('x-api-key', 'apiKey');
  }

  // --- Aggregator Extension Points ---

  /**
   * Resolves the internal courier code to route the request within the Ecotrack aggregator network.
   * Future implementation: Look up configured routing rules or default to a standard carrier.
   */
  protected resolveInternalCourier(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    request: any,
  ): EcotrackCourierCode {
    // Extension point for internal routing
    return 'DEFAULT';
  }

  // --- Interface Implementations ---

  async createShipment(
    request: CreateShipmentRequest,
  ): Promise<CreateShipmentResponse> {
    this.requireConfiguration(['apiKey']);
    this.validateRequestObject(request, [
      'shipmentId',
      'recipientName',
      'wilaya',
      'commune',
    ]);

    const targetCourier = this.resolveInternalCourier(request);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const payload = EcotrackMapper.toCreateShipmentPayload(
      request,
      targetCourier,
    );
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const endpoint = this.buildUrl(ECOTRACK_ENDPOINTS.CREATE_SHIPMENT);

    // TODO: Phase 8.X - Execute HTTP request via ShippingHttpClient

    return EcotrackMapper.toCreateShipmentResponse({
      success: true,
      shipment_id: 'mock-ecotrack-id',
      tracking_number: 'mock-eco-track',
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async cancelShipment(providerShipmentId: string): Promise<boolean> {
    this.requireConfiguration(['apiKey']);
    return true; // Stub
  }

  async trackShipment(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    providerTrackingNumber: string,
  ): Promise<TrackingResponse[]> {
    this.requireConfiguration(['apiKey']);
    return []; // Stub
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async generateLabel(providerShipmentId: string): Promise<LabelResponse> {
    this.requireConfiguration(['apiKey']);
    return { format: 'PDF', data: '' }; // Stub
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async schedulePickup(request: PickupRequest): Promise<PickupResponse> {
    this.requireConfiguration(['apiKey']);
    return { success: true }; // Stub
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async calculateRates(request: RateRequest): Promise<RateResponse> {
    this.requireConfiguration(['apiKey']);
    return {
      basePrice: 0,
      codFee: 0,
      insuranceFee: 0,
      totalPrice: 0,
      currency: 'DZD',
    }; // Stub
  }
}
