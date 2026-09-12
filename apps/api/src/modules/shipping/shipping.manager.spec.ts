import { Test, TestingModule } from '@nestjs/testing';
import { ShippingManager } from './shipping.manager';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { EcotrackProvider } from './providers/ecotrack.provider';
import { YalidineProvider } from './providers/yalidine.provider';
import { ZRExpressProvider } from './providers/zr-express.provider';
import { NoestProvider } from './providers/noest.provider';
import { MaystroProvider } from './providers/maystro.provider';
import { DhdProvider } from './providers/dhd.provider';
import { EmsProvider } from './providers/ems.provider';
import { SHIPPING_PROVIDERS } from './shipping-provider.registry';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';

describe('ShippingManager', () => {
  let manager: ShippingManager;
  let registry: ShippingProviderRegistry;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShippingManager,
        ShippingProviderRegistry,
        MockShippingProvider,
        EcotrackProvider,
        YalidineProvider,
        ZRExpressProvider,
        NoestProvider,
        MaystroProvider,
        DhdProvider,
        EmsProvider,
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
            DhdProvider,
            EmsProvider,
          ],
        },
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
      tenantId: 'tenant-1',
      storeId: 'store-1',
      shipmentId: 'shipment-1',
      idempotencyKey: 'shipment-1',
      orderId: '123',
      recipientName: 'Test',
      phone: '1234',
      address: 'Test Addr',
      wilaya: '16',
      commune: 'Algiers',
      isCod: false,
      codAmount: 0,
      currency: 'DZD',
      deliveryMode: 'HOME' as const,
      warehouse: { id: 'warehouse-1', code: 'WH-1', name: 'Main' },
      courierAccountId: 'account-1',
      items: [],
      packages: [],
    };

    const result = await manager.createShipmentWithContext('MOCK', {
      tenantId: 'tenant-1',
      environment: 'SANDBOX',
      configuration: { isProduction: false, apiKey: '' },
      credentials: {},
    }, payload);
    expect(result.providerShipmentId).toMatch(/^MOCK-/);
    expect(result.trackingNumber).toMatch(/^MOCK-TRACK-/);
  });

  it.each([
    () => manager.createShipment('tenant-1', undefined, {} as any),
    () => manager.trackShipment('tenant-1', 'MOCK', 'TRK-123'),
    () => manager.syncShipment('tenant-1', 'MOCK', 'TRK-123'),
    () => manager.cancelShipment('tenant-1', 'MOCK', 'TRK-123'),
    () => manager.getProviderHealth('tenant-1', 'MOCK'),
  ])('fences legacy calls that omit exact courier-account context', async (operation) => {
    await expect(operation()).rejects.toThrow(BadRequestException);
    await expect(operation()).rejects.toThrow('Explicit Store, Warehouse, CourierAccount');
  });

  it('fails closed when adapter configuration validation rejects', async () => {
    const mockProvider = registry.getProvider('MOCK') as any;
    const validation = jest.spyOn(mockProvider, 'validateCredentials').mockResolvedValueOnce(false);
    await expect(manager.validateConfiguration('MOCK', {
      tenantId: 'tenant-1',
      environment: 'SANDBOX',
      configuration: { isProduction: false, apiKey: '' },
      credentials: {},
    })).rejects.toThrow('configuration is invalid');
    validation.mockRestore();
  });

  it('rejects an unverified external create operation before adapter execution', async () => {
    const provider = registry.getProvider('YALIDINE') as any;
    const create = jest.spyOn(provider, 'createShipment');
    await expect(manager.createShipmentWithContext('YALIDINE', {
      tenantId: 'tenant-1',
      environment: 'SANDBOX',
      configuration: { isProduction: false, apiKey: '' },
      credentials: {},
    }, {} as any)).rejects.toThrow('OPERATION_NOT_SUPPORTED');
    expect(create).not.toHaveBeenCalled();
  });

});
