import { Injectable, BadRequestException } from '@nestjs/common';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import {
  CourierCapability,
  CourierProviderProfile,
  CreateShipmentPayload,
  ShipmentTrackingInfo,
  ShipmentDetails,
  ProviderHealthCheck,
} from './interfaces/shipping-provider.interface';
import {
  NormalizedCourierShipmentRequest,
  ShippingProviderContext,
} from './interfaces/shipping-provider.interface';

@Injectable()
export class ShippingManager {
  constructor(private readonly registry: ShippingProviderRegistry) {}

  async createShipment(
    _tenantId: string,
    _requestedProviderId: string | undefined,
    _payload: CreateShipmentPayload,
  ): Promise<{ providerId: string; trackingInfo: ShipmentTrackingInfo }> {
    throw this.explicitContextRequired();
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
    this.registry.assertCapability(providerId, 'CREATE_SHIPMENT');
    const provider = this.registry.getProvider(providerId);
    await this.validateConfiguration(providerId, context);
    return provider.createShipment(context, payload);
  }

  async getShipmentStatusWithContext(
    providerId: string,
    context: ShippingProviderContext,
    trackingNumber: string,
  ): Promise<ShipmentDetails> {
    this.registry.assertCapability(providerId, 'TRACK_SHIPMENT');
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

  getProviderProfile(providerId: string): CourierProviderProfile {
    return this.registry.getProviderProfile(providerId);
  }

  supportsCapability(providerId: string, capability: CourierCapability): boolean {
    return this.registry.supportsCapability(providerId, capability);
  }

  async trackShipment(_tenantId: string, _providerId: string, _trackingNumber: string): Promise<ShipmentDetails> {
    throw this.explicitContextRequired();
  }

  async syncShipment(_tenantId: string, _providerId: string, _trackingNumber: string): Promise<string> {
    throw this.explicitContextRequired();
  }

  async cancelShipment(_tenantId: string, _providerId: string, _trackingNumber: string): Promise<boolean> {
    throw this.explicitContextRequired();
  }

  async getProviderHealth(_tenantId: string, _providerId: string): Promise<ProviderHealthCheck> {
    throw this.explicitContextRequired();
  }

  private explicitContextRequired() {
    return new BadRequestException(
      'Explicit Store, Warehouse, CourierAccount, and provider context is required',
    );
  }
}
