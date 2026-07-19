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
  MAESTRO_PROVIDER_CODE,
  MAESTRO_ENDPOINTS,
} from './maestro.constants';
import { MaestroMapper } from './maestro.mapper';
import { ShippingProviderAuthStrategy } from '../auth/shipping-auth.strategy';
import { BearerTokenAuthStrategy } from '../auth/strategies/bearer-token-auth.strategy';

@Injectable()
export class MaestroProviderDriver extends BaseShippingProviderDriver {
  constructor(config: ProviderConfiguration) {
    super({
      ...config,
      providerCode: MAESTRO_PROVIDER_CODE,
    });
  }

  protected getAuthStrategy(): ShippingProviderAuthStrategy {
    return new BearerTokenAuthStrategy('apiKey'); // Assuming API key serves as the Bearer token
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
    ]);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const payload = MaestroMapper.toCreateOrderRequest(request);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const endpoint = this.buildUrl(MAESTRO_ENDPOINTS.CREATE_SHIPMENT);

    // TODO: Phase 8.X - Execute HTTP request via ShippingHttpClient

    return MaestroMapper.toCreateShipmentResponse({
      success: true,
      order_id: 'mock-maestro-id',
      tracking_code: 'mock-maestro-track',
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
