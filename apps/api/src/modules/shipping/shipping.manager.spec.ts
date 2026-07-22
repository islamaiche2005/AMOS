import { Test, TestingModule } from '@nestjs/testing';
import { ShippingManager } from './shipping.manager';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { ProviderConfigurationResolver } from './provider-configuration.resolver';
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { ProviderStatus } from './interfaces/shipping-provider.interface';

describe('ShippingManager', () => {
  let manager: ShippingManager;
  let registry: ShippingProviderRegistry;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShippingManager,
        ShippingProviderRegistry,
        MockShippingProvider,
        ProviderConfigurationResolver,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key: string) => {
              if (key === 'NODE_ENV') return 'development';
              return null;
            }),
          },
        },
      ],
    }).compile();

    manager = module.get<ShippingManager>(ShippingManager);
    registry = module.get<ShippingProviderRegistry>(ShippingProviderRegistry);
  });

  it('should be defined', () => {
    expect(manager).toBeDefined();
  });

  it('should create a shipment using the mock provider', async () => {
    const payload = {
      orderId: '123',
      recipientName: 'Test',
      phone: '1234',
      address: 'Test Addr',
      wilaya: '16',
      commune: 'Algiers',
      isCod: false,
      codAmount: 0,
      packages: [],
    };

    const result = await manager.createShipment('tenant-1', undefined, payload);
    expect(result.providerId).toBe('MOCK_PROVIDER');
    expect(result.trackingInfo).toBeDefined();
    expect(result.trackingInfo.trackingNumber).toMatch(/^TRK-MOCK-/);
  });

  it('should throw BadRequestException if tracking is unsupported', async () => {
    // Override capability temporarily for testing
    const mockProvider = registry.getProvider('MOCK_PROVIDER') as any;
    const originalTracking = mockProvider.capabilities.tracking;
    mockProvider.capabilities.tracking = false;

    await expect(manager.trackShipment('tenant-1', 'MOCK_PROVIDER', 'TRK-123')).rejects.toThrow(BadRequestException);

    // Restore
    mockProvider.capabilities.tracking = originalTracking;
  });

  it('should successfully get provider health', async () => {
    const health = await manager.getProviderHealth('tenant-1', 'MOCK_PROVIDER');
    expect(health.status).toBe(ProviderStatus.HEALTHY);
    expect(health.version).toBe('1.0.0');
  });
});
