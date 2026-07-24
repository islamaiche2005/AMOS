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
export class DhdProvider implements ShippingProvider {
  readonly providerId = 'DHD';

  readonly metadata: ProviderMetadata = {
    name: 'DHD',
    displayName: 'DHD Algeria',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: ['apiKey'],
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

  async validateCredentials(_context: ShippingProviderContext): Promise<boolean> {
    return true;
  }

  async healthCheck(_context: ShippingProviderContext): Promise<ProviderHealthCheck> {
    return {
      status: ProviderStatus.HEALTHY,
      latency: 55,
      lastCheck: new Date(),
      version: '1.0.0'
    };
  }

  async createShipment(_context: ShippingProviderContext, _payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    const uniqueId = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trackingNumber = `DHD-${uniqueId}`;
    
    return {
      trackingNumber,
      labelUrl: `https://api.dhd.dz/labels/${trackingNumber}.pdf`,
      status: 'WAITING_PICKUP'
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
    return { type: 'url', data: `https://api.dhd.dz/label/${trackingNumber}.pdf` };
  }

  async calculatePrice(_context: ShippingProviderContext, _payload: any): Promise<number> {
    return 600;
  }

  async getWilayas(_context: ShippingProviderContext): Promise<any[]> {
    return [{ id: 1, name: 'Adrar' }, { id: 16, name: 'Alger' }];
  }

  async getCommunes(_context: ShippingProviderContext, _wilayaId: string): Promise<any[]> {
    return [{ id: 1, name: 'Commune1' }];
  }

  async getOffices(_context: ShippingProviderContext, _communeId?: string): Promise<any[]> {
    return [];
  }

  async verifyWebhookSignature(context: ShippingProviderContext, payload: any, signature: string): Promise<boolean> {
    if (!context.configuration.apiKey) return false;
    
    // Simulate HMAC SHA256 signature verification for webhook idempotency and security
    const expectedSig = crypto
      .createHmac('sha256', context.configuration.apiKey)
      .update(JSON.stringify(payload))
      .digest('hex');
      
    return signature === expectedSig;
  }
}
