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
export class MockShippingProvider implements ShippingProvider {
  readonly providerId = 'MOCK';

  readonly metadata: ProviderMetadata = {
    name: 'Mock',
    displayName: 'Mock Shipping Provider',
    supportedFeatures: ['create_shipment', 'track_shipment'],
    requiredCredentials: [],
    supportsWebhook: true,
    supportsLabel: true,
    supportsPriceCalculation: true,
    supportsPickupPoints: false,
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

  async validateCredentials(_context: ShippingProviderContext): Promise<boolean> {
    return true;
  }

  async healthCheck(_context: ShippingProviderContext): Promise<ProviderHealthCheck> {
    return {
      status: ProviderStatus.HEALTHY,
      latency: 45, // ms
      lastCheck: new Date(),
      version: '1.0.0'
    };
  }

  async createShipment(_context: ShippingProviderContext, _payload: CreateShipmentPayload): Promise<ShipmentTrackingInfo> {
    // Generate a mock tracking number
    const uniqueId = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trackingNumber = `TRK-MOCK-${uniqueId}`;
    
    return {
      trackingNumber,
      labelUrl: `https://mock-provider.com/labels/${trackingNumber}.pdf`,
      status: 'WAITING_PICKUP'
    };
  }

  async trackShipment(context: ShippingProviderContext, trackingNumber: string): Promise<ShipmentDetails> {
    return {
      trackingNumber,
      status: 'IN_TRANSIT',
      history: [
        {
          status: 'CREATED',
          date: new Date(Date.now() - 86400000),
          location: 'Sender Warehouse'
        },
        {
          status: 'IN_TRANSIT',
          date: new Date(),
          location: 'Sorting Center Algiers'
        }
      ]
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
    return { type: 'url', data: `https://mock.com/label/${trackingNumber}.pdf` };
  }

  async calculatePrice(_context: ShippingProviderContext, _payload: any): Promise<number> {
    return 500;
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

  async verifyWebhookSignature(_context: ShippingProviderContext, _payload: any, _signature: string): Promise<boolean> {
    return false;
  }
}
