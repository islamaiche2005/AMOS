import { Test, TestingModule } from '@nestjs/testing';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { EcotrackProvider } from './providers/ecotrack.provider';
import { YalidineProvider } from './providers/yalidine.provider';
import { ZRExpressProvider } from './providers/zr-express.provider';
import { NoestProvider } from './providers/noest.provider';
import { MaystroProvider } from './providers/maystro.provider';
import { SHIPPING_PROVIDERS } from './shipping-provider.registry';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('ShippingProviderRegistry', () => {
  let registry: ShippingProviderRegistry;
  
  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShippingProviderRegistry,
        MockShippingProvider,
        EcotrackProvider,
        YalidineProvider,
        ZRExpressProvider,
        NoestProvider,
        MaystroProvider,
        {
          provide: SHIPPING_PROVIDERS,
          useFactory: (...providers: any[]) => providers,
          inject: [
            MockShippingProvider,
            EcotrackProvider,
            YalidineProvider,
            ZRExpressProvider,
            NoestProvider,
            MaystroProvider,
          ],
        },
      ],
    }).compile();

    registry = module.get<ShippingProviderRegistry>(ShippingProviderRegistry);
      });

  it('should be defined', () => {
    expect(registry).toBeDefined();
  });

  it('should register and return the mock provider', () => {
    const provider = registry.getProvider('MOCK');
    expect(provider).toBeDefined();
    expect(provider.providerId).toBe('MOCK');
  });

  it('should throw NotFoundException for unknown provider', () => {
    expect(() => {
      registry.getProvider('UNKNOWN_PROVIDER');
    }).toThrow(NotFoundException);
  });

  it('should return metadata for all registered providers', () => {
    const metadataList = registry.getProvidersMetadata();
    expect(metadataList.length).toBeGreaterThan(0);
    const mockMeta = metadataList.find(m => m.name === 'Mock');
    expect(mockMeta).toBeDefined();
    expect(mockMeta?.displayName).toBe('Mock Shipping Provider');
  });

  it('returns deterministic canonical MOCK capability and verification truth', () => {
    const profile = registry.getProviderProfile('mock');
    expect(profile).toMatchObject({
      code: 'MOCK',
      verificationStatus: 'VERIFIED_INTERNAL',
      adapterAvailable: true,
    });
    expect(profile.capabilities).toEqual(expect.arrayContaining([
      'TEST_CREDENTIALS',
      'CREATE_SHIPMENT',
      'TRACK_SHIPMENT',
      'HOME_DELIVERY',
      'STOP_DESK',
    ]));
  });

  it('does not treat source-derived external adapters as production-verified', () => {
    const profile = registry.getProviderProfile('YALIDINE');
    expect(profile.verificationStatus).toBe('UNVERIFIED_EXTERNAL');
    expect(profile.capabilities).toEqual([]);
    expect(registry.supportsCapability('YALIDINE', 'CREATE_SHIPMENT')).toBe(false);
  });

  it('fails unsupported operations explicitly', () => {
    expect(() => registry.assertCapability('YALIDINE', 'CREATE_SHIPMENT'))
      .toThrow(BadRequestException);
    expect(() => registry.assertCapability('YALIDINE', 'CREATE_SHIPMENT'))
      .toThrow('OPERATION_NOT_SUPPORTED');
  });
});
