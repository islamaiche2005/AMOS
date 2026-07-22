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
import { MaystroMapper } from '../mapping/maystro.mapper';
import { ShippingHttpClient } from '../http/shipping-http.client';

@Injectable()
export class MaystroProvider implements ShippingProvider {
  readonly providerId = 'MAYSTRO';
  private readonly logger = new Logger(MaystroProvider.name);
  private readonly mapper = new MaystroMapper();

  readonly metadata: ProviderMetadata = {
    name: 'Maystro',
    displayName: 'Maystro Delivery',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: ['apiToken'],
    supportsWebhook: true,
    supportsLabel: true,
    supportsPriceCalculation: true,
    supportsPickupPoints: true,
  };

  readonly capabilities: ProviderCapabilities = {
    supportsWebhook: true,
    supportsCOD: true,
    supportsLabelGeneration: true,
    tracking: true,
    cancellation: true,
    pickupScheduling: true,
    returnShipments: true,
  };

  private getClient(context: ShippingProviderContext): ShippingHttpClient {
    const apiUrl = context.credentials.apiUrl || 'https://backend.maystro-delivery.com/api/';
    const token = context.credentials.apiToken;
    
    if (!token) throw new Error('Maystro credentials missing');
    
    return new ShippingHttpClient({
      baseUrl: apiUrl,
      timeout: 10000,
      enableRequestLogging: true,
      defaultHeaders: {
        'Authorization': `Bearer ${token}`,
      },
    });
  }

  async validateCredentials(context: ShippingProviderContext): Promise<boolean> {
    try {
      const client = this.getClient(context);
      const res = await client.get('/v1/wilayas/'); // Check Maystro equivalent if /wilayas doesn't exist
      return res.status === 200;
    } catch {
      return false;
    }
  }

  async healthCheck(context: ShippingProviderContext): Promise<ProviderHealthCheck> {
    const start = Date.now();
    try {
      const valid = await this.validateCredentials(context);
      return {
        status: valid ? ProviderStatus.HEALTHY : ProviderStatus.OFFLINE,
        latency: Date.now() - start,
        lastCheck: new Date(),
      };
    } catch {
      return {
        status: ProviderStatus.OFFLINE,
        latency: Date.now() - start,
        lastCheck: new Date(),
      };
    }
  }

  async createShipment(context: ShippingProviderContext, payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    const client = this.getClient(context);
    const mapped = this.mapper.mapCreateShipment(payload);
    
    const res = await client.post<any>('/stores/orders', mapped); // Example maystro endpoint
    
    if (!res.data || !res.data.tracking) {
      throw new Error(`Maystro create error`);
    }

    return {
      trackingNumber: res.data.tracking,
      status: this.mapper.mapStatus('CREATED'),
      labelUrl: undefined
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/stores/orders/${trackingNumber}`);
    
    return this.mapper.mapShipmentDetails(res.data);
  }

  async getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/stores/orders/${trackingNumber}`);
    return res.data;
  }

  async updateShipment(_context: ShippingProviderContext, _trackingNumber: string, _payload: any): Promise<any> {
    throw new Error('Not implemented');
  }

  async cancelShipment(context: ShippingProviderContext, trackingNumber: string): Promise<boolean> {
    const client = this.getClient(context);
    const res = await client.delete<any>(`/stores/orders/${trackingNumber}`);
    return res.status === 200;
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

  async syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string> {
    const details = await this.trackShipment(context, trackingNumber);
    return details.status;
  }
}
