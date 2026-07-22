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
  readonly providerId = 'MOCK_PROVIDER';

  readonly metadata: ProviderMetadata = {
    providerId: 'MOCK_PROVIDER',
    displayName: 'Mock Delivery',
    country: 'DZ',
    logo: 'https://mock-provider.com/logo.png',
    website: 'https://mock-provider.com',
    supportedFeatures: ['TRACKING', 'COD'],
    supportedCountries: ['DZ'],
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
    // Mock always returns true
    return !!_context.credentials.apiKey;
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

  async syncShipment(_context: ShippingProviderContext, _trackingNumber: string): Promise<string> {
    // For mock, just return IN_TRANSIT
    return 'IN_TRANSIT';
  }
}
