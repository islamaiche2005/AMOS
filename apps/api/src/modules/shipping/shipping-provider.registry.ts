import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ShippingProvider, ProviderMetadata } from './interfaces/shipping-provider.interface';
import { MockShippingProvider } from './providers/mock-shipping.provider';

@Injectable()
export class ShippingProviderRegistry {
  private readonly logger = new Logger(ShippingProviderRegistry.name);
  private providers = new Map<string, ShippingProvider>();

  constructor(
    private readonly mockProvider: MockShippingProvider,
    // Inject future providers here
  ) {
    this.registerProvider(this.mockProvider);
  }

  private registerProvider(provider: ShippingProvider) {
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

  getProvidersMetadata(): ProviderMetadata[] {
    const metadata: ProviderMetadata[] = [];
    for (const provider of this.providers.values()) {
      metadata.push(provider.metadata);
    }
    return metadata;
  }
}
