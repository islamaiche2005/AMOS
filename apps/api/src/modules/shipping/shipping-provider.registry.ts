import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { ShippingProvider, ProviderMetadata } from './interfaces/shipping-provider.interface';

export const SHIPPING_PROVIDERS = 'SHIPPING_PROVIDERS';

@Injectable()
export class ShippingProviderRegistry {
  private readonly logger = new Logger(ShippingProviderRegistry.name);
  private providers = new Map<string, ShippingProvider>();

  constructor(
    @Inject(SHIPPING_PROVIDERS) providerList: ShippingProvider[]
  ) {
    for (const provider of providerList) {
      this.registerProvider(provider);
    }
  }

  public registerProvider(provider: ShippingProvider) {
    this.providers.set(provider.providerId, provider);
    this.logger.log(`Registered Shipping Provider: ${provider.providerId}`);
  }

  getProvider(providerId: string): ShippingProvider {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new NotFoundException(`Shipping provider with ID ${providerId} not found or not registered.`);
    }
    return provider;
  }

  hasProvider(providerId: string): boolean {
    return this.providers.has(providerId);
  }

  getProvidersMetadata(): ProviderMetadata[] {
    const metadata: ProviderMetadata[] = [];
    for (const provider of this.providers.values()) {
      metadata.push(provider.metadata);
    }
    return metadata;
  }
}
