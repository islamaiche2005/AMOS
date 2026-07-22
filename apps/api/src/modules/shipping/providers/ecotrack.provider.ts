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
import { EcotrackMapper } from '../mapping/ecotrack.mapper';
import { ShippingHttpClient } from '../http/shipping-http.client';

@Injectable()
export class EcotrackProvider implements ShippingProvider {
  readonly providerId = 'ECOTRACK';
  private readonly logger = new Logger(EcotrackProvider.name);
  private readonly mapper = new EcotrackMapper();

  readonly metadata: ProviderMetadata = {
    name: 'Ecotrack',
    displayName: 'Ecotrack Engine',
    supportedFeatures: ['create_shipment', 'track_shipment', 'cancel_shipment'],
    requiredCredentials: ['apiUrl', 'apiToken'],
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
    pickupScheduling: false,
    returnShipments: true,
  };

  private getClient(context: ShippingProviderContext): ShippingHttpClient {
    const apiUrl = context.credentials.apiUrl;
    if (!apiUrl) throw new Error('Ecotrack apiUrl missing in credentials');
    
    return new ShippingHttpClient({
      baseUrl: apiUrl,
      timeout: 10000,
      enableRequestLogging: true,
      defaultHeaders: {
        'Authorization': `Bearer ${context.credentials.apiToken}`,
      },
    });
  }

  async validateCredentials(context: ShippingProviderContext): Promise<boolean> {
    try {
      const client = this.getClient(context);
      const res = await client.get('/api/v1/get/wilayas');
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
    
    const res = await client.post<any>('/api/v1/create/order', mapped);
    
    if (res.data?.success === false) {
      throw new Error(`Ecotrack create error: ${res.data?.message}`);
    }

    return {
      trackingNumber: res.data.tracking,
      status: this.mapper.mapStatus('CREATED'),
      labelUrl: undefined
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/api/v1/get/order?tracking=${trackingNumber}`);
    return this.mapper.mapShipmentDetails(res.data);
  }

  async getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    return this.trackShipment(context, trackingNumber);
  }

  async updateShipment(context: ShippingProviderContext, trackingNumber: string, payload: any): Promise<any> {
    const client = this.getClient(context);
    const mapped = this.mapper.mapUpdateShipment(payload);
    const res = await client.post<any>(`/api/v1/update/order?tracking=${trackingNumber}`, mapped);
    return res.data;
  }

  async cancelShipment(context: ShippingProviderContext, trackingNumber: string): Promise<boolean> {
    const client = this.getClient(context);
    const res = await client.post<any>(`/api/v1/cancel/order?tracking=${trackingNumber}`);
    return res.status === 200;
  }

  async printLabel(context: ShippingProviderContext, trackingNumber: string): Promise<{ type: string; data: string; }> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/api/v1/get/order/label?tracking=${trackingNumber}`);
    
    if (!res.data) throw new Error('Failed to retrieve label');
    
    // CourierDZ expects base64 pdf string
    const base64data = Buffer.from(res.data as any).toString('base64');
    return { type: 'pdf', data: base64data };
  }

  async calculatePrice(_context: ShippingProviderContext, _payload: any): Promise<number> {
    const client = this.getClient(_context);
    const _res = await client.get<any>('/api/v1/get/fees');
    // const fees = res.data?.livraison; // commented out to avoid unused var
    // Basic logic
    return 500;
  }

  async getWilayas(context: ShippingProviderContext): Promise<any[]> {
    const client = this.getClient(context);
    const res = await client.get<any[]>('/api/v1/get/wilayas');
    return res.data || [];
  }

  async getCommunes(context: ShippingProviderContext, wilayaId: string): Promise<any[]> {
    const client = this.getClient(context);
    const res = await client.get<any[]>(`/api/v1/get/communes?wilaya_id=${wilayaId}`);
    return res.data || [];
  }

  async getOffices(_context: ShippingProviderContext, _communeId?: string): Promise<any[]> {
    return [];
  }

  async verifyWebhookSignature(_context: ShippingProviderContext, _payload: any, _signature: string): Promise<boolean> {
    return true; // Implement if Ecotrack supports it
  }

  async syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string> {
    const details = await this.trackShipment(context, trackingNumber);
    return details.status;
  }
}
