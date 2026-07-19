import { Injectable } from '@nestjs/common';
import {
  ShippingProviderAdapter,
  ShippingProviderCapabilities,
} from '../adapters/shipping-provider.adapter';

@Injectable()
export class CapabilityResolver {
  async merge(
    staticCapabilities: ShippingProviderCapabilities,
    adapter: ShippingProviderAdapter,
  ): Promise<ShippingProviderCapabilities> {
    const dynamicCapabilities = await adapter.getCapabilities();

    return {
      ...staticCapabilities,
      ...dynamicCapabilities,
    };
  }
}
