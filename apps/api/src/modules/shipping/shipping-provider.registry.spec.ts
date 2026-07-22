import { Test, TestingModule } from '@nestjs/testing';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { NotFoundException } from '@nestjs/common';

describe('ShippingProviderRegistry', () => {
  let registry: ShippingProviderRegistry;
  
  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShippingProviderRegistry,
        MockShippingProvider,
      ],
    }).compile();

    registry = module.get<ShippingProviderRegistry>(ShippingProviderRegistry);
      });

  it('should be defined', () => {
    expect(registry).toBeDefined();
  });

  it('should register and return the mock provider', () => {
    const provider = registry.getProvider('MOCK_PROVIDER');
    expect(provider).toBeDefined();
    expect(provider.providerId).toBe('MOCK_PROVIDER');
  });

  it('should throw NotFoundException for unknown provider', () => {
    expect(() => {
      registry.getProvider('UNKNOWN_PROVIDER');
    }).toThrow(NotFoundException);
  });

  it('should return metadata for all registered providers', () => {
    const metadataList = registry.getProvidersMetadata();
    expect(metadataList.length).toBeGreaterThan(0);
    expect(metadataList[0].providerId).toBe('MOCK_PROVIDER');
    expect(metadataList[0].displayName).toBe('Mock Delivery');
  });
});
