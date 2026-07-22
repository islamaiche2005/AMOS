import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ShippingProvider, ProviderMetadata } from './interfaces/shipping-provider.interface';
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { EcotrackProvider } from './providers/ecotrack.provider';
import { YalidineProvider } from './providers/yalidine.provider';
import { ZRExpressProvider } from './providers/zr-express.provider';
import { NoestProvider } from './providers/noest.provider';
import { MaystroProvider } from './providers/maystro.provider';
@Injectable()
export class ShippingProviderRegistry {
  private readonly logger = new Logger(ShippingProviderRegistry.name);
  private providers = new Map<string, ShippingProvider>();

  constructor(
    private readonly mockProvider: MockShippingProvider,
    private readonly ecotrackProvider: EcotrackProvider,
    private readonly yalidineProvider: YalidineProvider,
    private readonly zrExpressProvider: ZRExpressProvider,
    private readonly noestProvider: NoestProvider,
    private readonly maystroProvider: MaystroProvider,
  ) {
    this.registerProvider(this.mockProvider);
    this.registerProvider(this.ecotrackProvider);
    this.registerProvider(this.yalidineProvider);
    this.registerProvider(this.zrExpressProvider);
    this.registerProvider(this.noestProvider);
    this.registerProvider(this.maystroProvider);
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
