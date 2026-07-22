import { Injectable, Logger } from '@nestjs/common';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { ShippingProvider, CreateShipmentPayload, ShipmentTrackingInfo, ShipmentDetails } from './interfaces/shipping-provider.interface';

@Injectable()
export class ShippingManager {
  private readonly logger = new Logger(ShippingManager.name);

  constructor(
    private readonly registry: ShippingProviderRegistry,
  ) {}

  private getActiveProvider(tenantId: string, requestedProviderId?: string): ShippingProvider {
    // In a real scenario, this might look up tenant settings to see what their default provider is.
    // For now, if a specific provider is requested, we use it. Otherwise, fallback to MOCK.
    const providerId = requestedProviderId || 'MOCK_PROVIDER';
    return this.registry.getProvider(providerId);
  }

  async createShipment(
    tenantId: string, 
    requestedProviderId: string | undefined, 
    payload: CreateShipmentPayload
  ): Promise<{ providerId: string; trackingInfo: ShipmentTrackingInfo }> {
    const provider = this.getActiveProvider(tenantId, requestedProviderId);
    this.logger.log(`Dispatching createShipment to provider: ${provider.providerId}`);
    
    const trackingInfo = await provider.createShipment(payload);
    return { providerId: provider.providerId, trackingInfo };
  }

  async getShipmentDetails(tenantId: string, providerId: string, trackingNumber: string): Promise<ShipmentDetails> {
    const provider = this.getActiveProvider(tenantId, providerId);
    return provider.getShipment(trackingNumber);
  }

  async cancelShipment(tenantId: string, providerId: string, trackingNumber: string): Promise<boolean> {
    const provider = this.getActiveProvider(tenantId, providerId);
    return provider.cancelShipment(trackingNumber);
  }

  async refreshStatus(tenantId: string, providerId: string, trackingNumber: string): Promise<string> {
    const provider = this.getActiveProvider(tenantId, providerId);
    return provider.refreshStatus(trackingNumber);
  }
}
