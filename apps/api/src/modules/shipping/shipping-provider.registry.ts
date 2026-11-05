import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { COURIER_PROVIDER_CATALOG } from './courier-provider.catalog';
import {
  CourierCapability,
  CourierProviderProfile,
  ProviderMetadata,
  ShippingProvider,
} from './interfaces/shipping-provider.interface';

export const SHIPPING_PROVIDERS = 'SHIPPING_PROVIDERS';

@Injectable()
export class ShippingProviderRegistry {
  private readonly logger = new Logger(ShippingProviderRegistry.name);
  private readonly providers = new Map<string, ShippingProvider>();
  private readonly catalog = new Map(
    COURIER_PROVIDER_CATALOG.map((entry) => [entry.code, entry] as const),
  );

  constructor(
    @Inject(SHIPPING_PROVIDERS) providerList: ShippingProvider[]
  ) {
    for (const provider of providerList) {
      this.registerProvider(provider);
    }
  }

  public registerProvider(provider: ShippingProvider) {
    const code = provider.providerId.trim().toUpperCase();
    if (!this.catalog.has(code)) {
      throw new Error(`Shipping provider ${code} is not declared in the canonical catalog`);
    }
    if (this.providers.has(code)) {
      throw new Error(`Shipping provider ${code} is registered more than once`);
    }
    this.providers.set(code, provider);
    this.logger.log(`Registered Shipping Provider: ${code}`);
  }

  getProvider(providerId: string): ShippingProvider {
    const code = providerId.trim().toUpperCase();
    const provider = this.providers.get(code);
    if (!provider) {
      throw new NotFoundException('PROVIDER_NOT_SUPPORTED: Courier provider is not registered');
    }
    return provider;
  }

  hasProvider(providerId: string): boolean {
    return this.providers.has(providerId.trim().toUpperCase());
  }

  getProviderProfile(providerId: string): CourierProviderProfile {
    const code = providerId.trim().toUpperCase();
    const entry = this.catalog.get(code);
    if (!entry) {
      throw new NotFoundException('PROVIDER_NOT_SUPPORTED: Courier provider is not in the canonical registry');
    }
    return {
      ...entry,
      adapterAvailable: this.providers.has(code),
    };
  }

  findProviderProfile(providerId: string): CourierProviderProfile | null {
    try {
      return this.getProviderProfile(providerId);
    } catch {
      return null;
    }
  }

  listProviderProfiles(): CourierProviderProfile[] {
    return COURIER_PROVIDER_CATALOG.map((entry) => ({
      ...entry,
      adapterAvailable: this.providers.has(entry.code),
    }));
  }

  supportsCapability(providerId: string, capability: CourierCapability): boolean {
    const profile = this.findProviderProfile(providerId);
    return Boolean(
      profile?.adapterAvailable
      && profile.verificationStatus !== 'UNVERIFIED_EXTERNAL'
      && profile.capabilities.includes(capability),
    );
  }

  assertCapability(providerId: string, capability: CourierCapability): void {
    const profile = this.getProviderProfile(providerId);
    if (
      !profile.adapterAvailable
      || profile.verificationStatus === 'UNVERIFIED_EXTERNAL'
      || !profile.capabilities.includes(capability)
    ) {
      throw new BadRequestException(
        'OPERATION_NOT_SUPPORTED: Courier operation is not verified for this provider',
      );
    }
  }

  getProvidersMetadata(): ProviderMetadata[] {
    const metadata: ProviderMetadata[] = [];
    for (const provider of this.providers.values()) {
      metadata.push(provider.metadata);
    }
    return metadata;
  }
}
