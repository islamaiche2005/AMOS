import { Injectable } from '@nestjs/common';
import { 
  ShippingProvider, 
  CreateShipmentPayload, 
  ShipmentTrackingInfo, 
  ShipmentDetails,
  ProviderCapabilities,
  ProviderHealthCheck,
  ProviderMetadata,
  ShippingProviderContext,
  ProviderStatus
} from '../interfaces/shipping-provider.interface';
import * as crypto from 'crypto';

@Injectable()
export class EmsProvider implements ShippingProvider {
  readonly providerId = 'EMS';

  readonly metadata: ProviderMetadata = {
    name: 'EMS',
    displayName: 'EMS Champion Post Algeria',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: ['apiKey', 'apiSecret'],
    supportsWebhook: true,
    supportsLabel: true,
    supportsPriceCalculation: true,
    supportsPickupPoints: true,
  };

  readonly capabilities: ProviderCapabilities = {
    supportsWebhook: true,
    supportsCOD: false, // EMS usually doesn't do COD for standard e-commerce in the same way as private couriers
    supportsLabelGeneration: true,
    tracking: true,
    cancellation: true,
    pickupScheduling: false,
    returnShipments: true,
  };

  async validateCredentials(_context: ShippingProviderContext): Promise<boolean> {
    return true;
  }

  async healthCheck(_context: ShippingProviderContext): Promise<ProviderHealthCheck> {
    return {
      status: ProviderStatus.HEALTHY,
      latency: 120,
      lastCheck: new Date(),
      version: '2.0.0'
    };
  }

  async createShipment(_context: ShippingProviderContext, _payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    const uniqueId = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trackingNumber = `EMS-${uniqueId}`;
    
    return {
      trackingNumber,
      labelUrl: `https://api.ems.dz/labels/${trackingNumber}.pdf`,
      status: 'CREATED'
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    return {
      trackingNumber,
      status: 'IN_TRANSIT',
      history: []
    };
  }

  async cancelShipment(_context: ShippingProviderContext, _trackingNumber: string): Promise<boolean> {
    return true;
  }

  async syncShipment(
    _context: ShippingProviderContext,
    _trackingNumber: string,
  ): Promise<string> {
    return 'DELIVERED';
  }

  async getShipment(_context: ShippingProviderContext, trackingNumber: string): Promise<any> {
    return { trackingNumber, status: 'DELIVERED' };
  }

  async updateShipment(_context: ShippingProviderContext, trackingNumber: string, _payload: any): Promise<any> {
    return { trackingNumber, status: 'UPDATED' };
  }

  async printLabel(_context: ShippingProviderContext, trackingNumber: string): Promise<{ type: string; data: string }> {
    return { type: 'url', data: `https://api.ems.dz/label/${trackingNumber}.pdf` };
  }

  async calculatePrice(_context: ShippingProviderContext, _payload: any): Promise<number> {
    return 800; // EMS is typically more expensive
  }

  async getWilayas(_context: ShippingProviderContext): Promise<any[]> {
    return [{ id: 1, name: 'Adrar' }, { id: 16, name: 'Alger' }];
  }

  async getCommunes(_context: ShippingProviderContext, _wilayaId: string): Promise<any[]> {
    return [{ id: 1, name: 'Commune1' }];
  }

  async getOffices(_context: ShippingProviderContext, _communeId?: string): Promise<any[]> {
    return [{ id: 'EMS-ALGER-CENTRE', name: 'EMS Alger Centre', wilaya: 'Alger', commune: 'Alger Centre' }];
  }

  async verifyWebhookSignature(context: ShippingProviderContext, payload: any, signature: string): Promise<boolean> {
    if (!context.configuration.apiSecret) return false;
    
    const expectedSig = crypto
      .createHmac('sha256', context.configuration.apiSecret)
      .update(JSON.stringify(payload))
      .digest('hex');
      
    return signature === expectedSig;
  }
}
