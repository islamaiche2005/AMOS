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
import { YalidineMapper } from '../mapping/yalidine.mapper';
import { ShippingHttpClient } from '../http/shipping-http.client';

@Injectable()
export class YalidineProvider implements ShippingProvider {
  readonly providerId = 'YALIDINE';
  private readonly logger = new Logger(YalidineProvider.name);
  private readonly mapper = new YalidineMapper();

  readonly metadata: ProviderMetadata = {
    name: 'Yalidine',
    displayName: 'Yalidine Express',
    supportedFeatures: ['create_shipment', 'track_shipment', 'cancel_shipment'],
    requiredCredentials: ['apiId', 'apiToken'],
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
    const apiUrl = context.credentials.apiUrl || 'https://api.yalidine.app';
    const apiId = context.credentials.apiId;
    const apiToken = context.credentials.apiToken;
    
    if (!apiId || !apiToken) throw new Error('Yalidine credentials missing');
    
    return new ShippingHttpClient({
      baseUrl: apiUrl,
      timeout: 10000,
      enableRequestLogging: true,
      defaultHeaders: {
        'X-API-ID': apiId,
        'X-API-TOKEN': apiToken,
      },
    });
  }

  async validateCredentials(context: ShippingProviderContext): Promise<boolean> {
    try {
      const client = this.getClient(context);
      const res = await client.get('/v1/wilayas/');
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
    
    const res = await client.post<any>('/v1/parcels/', [mapped]);
    
    const orderResponse = res.data?.[payload.orderId];
    if (orderResponse?.success !== 'true') {
      throw new Error(`Yalidine create error: ${orderResponse?.message}`);
    }

    return {
      trackingNumber: orderResponse.tracking,
      status: this.mapper.mapStatus('CREATED'),
      labelUrl: orderResponse.label
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/v1/parcels/${trackingNumber}`);
    
    if (res.data?.total_data === 0) {
      throw new Error('Tracking ID not found');
    }

    return this.mapper.mapShipmentDetails(res.data?.data?.[0]);
  }

  async getShipment(context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/v1/parcels/${trackingNumber}`);
    return res.data?.data?.[0];
  }

  async updateShipment(_context: ShippingProviderContext, _trackingNumber: string, _payload: any): Promise<any> {
    throw new Error('Yalidine does not support updateShipment');
  }

  async cancelShipment(context: ShippingProviderContext, trackingNumber: string): Promise<boolean> {
    const client = this.getClient(context);
    const res = await client.delete(`/v1/parcels/${trackingNumber}`);
    return res.status === 200;
  }

  async printLabel(context: ShippingProviderContext, trackingNumber: string): Promise<{ type: string; data: string; }> {
    const details = await this.getShipment(context, trackingNumber);
    if (!details?.label) throw new Error('Label not found');
    return { type: 'url', data: details.label };
  }

  async calculatePrice(context: ShippingProviderContext, payload: any): Promise<number> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/v1/fees/?from_wilaya_id=${payload.fromWilaya}&to_wilaya_id=${payload.toWilaya}`);
    return res.data?.[0]?.price || 0;
  }

  async getWilayas(context: ShippingProviderContext): Promise<any[]> {
    const client = this.getClient(context);
    const res = await client.get<any>('/v1/wilayas/');
    return res.data?.data || [];
  }

  async getCommunes(context: ShippingProviderContext, wilayaId: string): Promise<any[]> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/v1/communes/?wilaya_id=${wilayaId}`);
    return res.data?.data || [];
  }

  async getOffices(context: ShippingProviderContext, communeId?: string): Promise<any[]> {
    const client = this.getClient(context);
    const res = await client.get<any>(`/v1/stopdesks/?commune_id=${communeId}`);
    return res.data?.data || [];
  }

  async verifyWebhookSignature(_context: ShippingProviderContext, _payload: any, _signature: string): Promise<boolean> {
    return true; 
  }

  async syncShipment(context: ShippingProviderContext, trackingNumber: string): Promise<string> {
    const details = await this.trackShipment(context, trackingNumber);
    return details.status;
  }
}
