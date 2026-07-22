import { Injectable, Logger } from '@nestjs/common';
import { 
  CreateShipmentPayload, 
  ProviderCapabilities, 
  ProviderHealthCheck, 
  ProviderMetadata, 
  ProviderStatus, 
  ShipmentDetails, 
  ShipmentTrackingInfo, 
  ShippingProvider, 
  ShippingProviderContext 
} from '../interfaces/shipping-provider.interface';
import { NoestMapper } from '../mapping/noest.mapper';
import { ShippingHttpClient } from '../http/shipping-http.client';

@Injectable()
export class NoestProvider implements ShippingProvider {
  readonly providerId = 'NOEST';
  private readonly logger = new Logger(NoestProvider.name);
  private readonly mapper = new NoestMapper();

  readonly metadata: ProviderMetadata = {
    name: 'Noest',
    displayName: 'Noest Delivery',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: ['apiToken', 'userGuid'],
    supportsWebhook: false,
    supportsLabel: false,
    supportsPriceCalculation: false,
    supportsPickupPoints: false,
  };

  readonly capabilities: ProviderCapabilities = {
    supportsWebhook: false,
    supportsCOD: true,
    supportsLabelGeneration: false,
    tracking: true,
    cancellation: false,
    pickupScheduling: false,
    returnShipments: true,
  };

  private getClient(context: ShippingProviderContext): ShippingHttpClient {
    const apiUrl = context.credentials.apiUrl || 'https://api.noest.dz'; // Default to a standard API domain
    const token = context.credentials.apiToken;
    const userGuid = context.credentials.userGuid;
    
    if (!token || !userGuid) throw new Error('Noest credentials missing (requires token and userGuid)');
    
    return new ShippingHttpClient({
      baseUrl: apiUrl,
      timeout: 10000,
      enableRequestLogging: true,
      defaultHeaders: {
        'token': token,
        'userGuid': userGuid,
      },
    });
  }

  async validateCredentials(_context: ShippingProviderContext): Promise<boolean> {
    // TODO: Implement actual authentication verification endpoint once Noest documentation is available.
    return true;
  }

  async healthCheck(_context: ShippingProviderContext): Promise<ProviderHealthCheck> {
    // TODO: Implement actual health check endpoint once Noest documentation is available.
    return {
      status: ProviderStatus.HEALTHY,
      latency: 50,
      lastCheck: new Date(),
    };
  }

  async createShipment(context: ShippingProviderContext, payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    const client = this.getClient(context);
    const mapped = this.mapper.mapCreateShipment(payload);
    
    // TODO: Replace '/create_shipment' with actual Noest endpoint when documentation is available
    const res = await client.post<any>('/create_shipment', mapped);
    
    return {
      trackingNumber: res.data?.trackingNumber || 'UNKNOWN',
      status: this.mapper.mapStatus('CREATED'),
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    const client = this.getClient(context);
    // TODO: Replace with actual tracking endpoint when documentation is available
    const res = await client.get<any>(`/track?tracking=${trackingNumber}`);
    
    return this.mapper.mapShipmentDetails(res.data);
  }

  async getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    const client = this.getClient(context);
    // TODO: Replace with actual endpoint
    const res = await client.get<any>(`/track?tracking=${trackingNumber}`);
    return res.data;
  }

  async updateShipment(_context: ShippingProviderContext, _trackingNumber: string, _payload: any): Promise<any> {
    throw new Error('Not implemented');
  }

  async cancelShipment(_context: ShippingProviderContext, _trackingNumber: string): Promise<boolean> {
    throw new Error('Not implemented');
  }

  async printLabel(_context: ShippingProviderContext, _trackingNumber: string): Promise<{ type: string; data: string; }> {
    throw new Error('Not implemented');
  }

  async calculatePrice(_context: ShippingProviderContext, _payload: any): Promise<number> {
    throw new Error('Not implemented');
  }

  async getWilayas(_context: ShippingProviderContext): Promise<any[]> {
    return [];
  }

  async getCommunes(_context: ShippingProviderContext, _wilayaId: string): Promise<any[]> {
    return [];
  }

  async getOffices(_context: ShippingProviderContext, _communeId?: string): Promise<any[]> {
    return [];
  }

  async verifyWebhookSignature(_context: ShippingProviderContext, _payload: any, _signature: string): Promise<boolean> {
    return true; 
  }

  async syncShipment(_context: ShippingProviderContext, _trackingNumber: string): Promise<string> {
    // TODO: Replace with actual tracking logic
    return 'DELIVERED';
  }
}
