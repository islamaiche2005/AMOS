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
import { ZRExpressMapper } from '../mapping/zr-express.mapper';
import { ShippingHttpClient } from '../http/shipping-http.client';

@Injectable()
export class ZRExpressProvider implements ShippingProvider {
  readonly providerId = 'ZREXPRESS';
  private readonly logger = new Logger(ZRExpressProvider.name);
  private readonly mapper = new ZRExpressMapper();

  readonly metadata: ProviderMetadata = {
    name: 'ZRExpress',
    displayName: 'ZR Express (Procolis)',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: ['apiToken', 'apiId'], // In Procolis token = token, key = apiId
    supportsWebhook: false,
    supportsLabel: false, // Or true if implemented
    supportsPriceCalculation: false,
    supportsPickupPoints: false,
  };

  readonly capabilities: ProviderCapabilities = {
    supportsWebhook: false,
    supportsCOD: true,
    supportsLabelGeneration: true,
    tracking: true,
    cancellation: false, // Procolis api might not support cancel
    pickupScheduling: false,
    returnShipments: true,
  };

  private getClient(context: ShippingProviderContext): ShippingHttpClient {
    const apiUrl = context.credentials.apiUrl || 'https://procolis.com/api_v1';
    const token = context.credentials.apiToken;
    const key = context.credentials.apiId; // We map Procolis 'key' to 'apiId'
    
    if (!token || !key) throw new Error('ZR Express credentials missing');
    
    return new ShippingHttpClient({
      baseUrl: apiUrl,
      timeout: 10000,
      enableRequestLogging: true,
      defaultHeaders: {
        'token': token,
        'key': key,
      },
    });
  }

  async validateCredentials(context: ShippingProviderContext): Promise<boolean> {
    try {
      const client = this.getClient(context);
      const res = await client.get('/token');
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
    
    const res = await client.post<any>('/add_colis', mapped);
    
    // Check if the order creation was successful
    if (res.data === '0' || !res.data) {
      throw new Error(`ZR Express create error`);
    }

    return {
      trackingNumber: String(res.data),
      status: this.mapper.mapStatus('CREATED'),
      labelUrl: undefined
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/suivi_colis?Tracking=${trackingNumber}`);
    
    if (res.data?.total_data === 0) {
      throw new Error('Tracking ID not found');
    }

    return this.mapper.mapShipmentDetails(res.data?.[0]);
  }

  async getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/suivi_colis?Tracking=${trackingNumber}`);
    return res.data?.[0];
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

  async syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string> {
    const details = await this.trackShipment(context, trackingNumber);
    return details.status;
  }
}
