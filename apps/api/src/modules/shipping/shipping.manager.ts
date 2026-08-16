import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { 
  CreateShipmentPayload, 
  ShipmentTrackingInfo, 
  ShipmentDetails,
  ProviderHealthCheck
} from './interfaces/shipping-provider.interface';
import {
  NormalizedCourierShipmentRequest,
  ShippingProviderContext,
} from './interfaces/shipping-provider.interface';
import { ProviderConfigurationResolver } from './provider-configuration.resolver';

@Injectable()
export class ShippingManager {
  private readonly logger = new Logger(ShippingManager.name);

  constructor(
    private readonly registry: ShippingProviderRegistry,
    private readonly configResolver: ProviderConfigurationResolver,
  ) {}

  private async getProviderAndContext(tenantId: string, requestedCompanyId?: string) {
    const companyId = requestedCompanyId || 'MOCK';
    const context = await this.configResolver.buildContext(tenantId, companyId);
    
    // context.credentials.engineId comes from the resolver if it's a real company
    const providerId = context.credentials.engineId || companyId;
    const provider = this.registry.getProvider(providerId);
    
    return { provider, context };
  }

  async createShipment(
    tenantId: string, 
    requestedProviderId: string | undefined, 
    payload: CreateShipmentPayload
  ): Promise<{ providerId: string; trackingInfo: ShipmentTrackingInfo }> {
    const { provider, context } = await this.getProviderAndContext(tenantId, requestedProviderId);
    this.logger.log(`Dispatching createShipment to provider: ${provider.providerId}`);
    
    const trackingInfo = await provider.createShipment(context, payload);
    return { providerId: provider.providerId, trackingInfo };
  }

  async validateConfiguration(
    providerId: string,
    context: ShippingProviderContext,
  ): Promise<void> {
    const provider = this.registry.getProvider(providerId);
    if (!(await provider.validateCredentials(context))) {
      throw new BadRequestException('Courier account configuration is invalid');
    }
  }

  async createShipmentWithContext(
    providerId: string,
    context: ShippingProviderContext,
    payload: NormalizedCourierShipmentRequest,
  ): Promise<ShipmentTrackingInfo> {
    const provider = this.registry.getProvider(providerId);
    await this.validateConfiguration(providerId, context);
    return provider.createShipment(context, payload);
  }

  async getShipmentStatusWithContext(
    providerId: string,
    context: ShippingProviderContext,
    trackingNumber: string,
  ): Promise<ShipmentDetails> {
    const provider = this.registry.getProvider(providerId);
    if (!provider.capabilities.tracking) {
      throw new BadRequestException('Courier adapter does not support tracking');
    }
    return provider.trackShipment(context, trackingNumber);
  }

  normalizeStatus(providerId: string, rawStatus: string): string | null {
    const provider = this.registry.getProvider(providerId);
    return provider.normalizeStatus?.(rawStatus) ?? null;
  }

  isRegistered(providerId: string): boolean {
    return this.registry.hasProvider(providerId);
  }

  async trackShipment(tenantId: string, providerId: string, trackingNumber: string): Promise<ShipmentDetails> {
    const { provider, context } = await this.getProviderAndContext(tenantId, providerId);
    
    if (!provider.capabilities.tracking) {
      throw new BadRequestException(`Provider ${provider.providerId} does not support real-time tracking`);
    }

    return provider.trackShipment(context, trackingNumber);
  }

  async syncShipment(tenantId: string, providerId: string, trackingNumber: string): Promise<string> {
    const { provider, context } = await this.getProviderAndContext(tenantId, providerId);
    
    if (!provider.capabilities.tracking) {
      throw new BadRequestException(`Provider ${provider.providerId} does not support status synchronization`);
    }

    return provider.syncShipment(context, trackingNumber);
  }

  async cancelShipment(tenantId: string, providerId: string, trackingNumber: string): Promise<boolean> {
    const { provider, context } = await this.getProviderAndContext(tenantId, providerId);
    
    if (!provider.capabilities.cancellation) {
      throw new BadRequestException(`Provider ${provider.providerId} does not support shipment cancellation`);
    }

    return provider.cancelShipment(context, trackingNumber);
  }

  async getProviderHealth(tenantId: string, providerId: string): Promise<ProviderHealthCheck> {
    const { provider, context } = await this.getProviderAndContext(tenantId, providerId);
    return provider.healthCheck(context);
  }
}
