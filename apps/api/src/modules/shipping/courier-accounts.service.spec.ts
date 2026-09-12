import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CourierAccountsService } from './courier-accounts.service';

describe('CourierAccountsService', () => {
  const mockProfile: any = {
    code: 'MOCK',
    displayName: 'AMOS Mock Courier',
    verificationStatus: 'VERIFIED_INTERNAL',
    adapterAvailable: true,
    capabilities: [
      'TEST_CREDENTIALS',
      'CREATE_SHIPMENT',
      'TRACK_SHIPMENT',
      'HOME_DELIVERY',
      'STOP_DESK',
    ],
    credentialFields: [],
  };
  const externalProfile: any = {
    code: 'YALIDINE',
    displayName: 'Yalidine',
    verificationStatus: 'UNVERIFIED_EXTERNAL',
    adapterAvailable: true,
    capabilities: [],
    credentialFields: [],
  };
  const warehouse = {
    id: 'warehouse-1', tenantId: 'tenant-1', storeId: 'store-1',
    name: 'Main', code: 'WH-1', isActive: true, deletedAt: null,
  };
  const account = {
    id: 'account-1', tenantId: 'tenant-1', providerId: 'provider-1',
    warehouseId: warehouse.id, name: 'AMOS P1-20 MOCK Courier',
    apiCredentials: 'encrypted', enabled: true,
    provider: { id: 'provider-1', code: 'MOCK', name: 'Mock', enabled: true },
    warehouse,
    createdAt: new Date('2026-09-12T00:00:00.000Z'),
    updatedAt: new Date('2026-09-12T00:00:00.000Z'),
  };

  let prisma: any;
  let registry: any;
  let manager: any;
  let encryption: any;
  let audit: any;
  let service: CourierAccountsService;

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-1' }) },
      warehouse: { findFirst: jest.fn().mockResolvedValue({ id: 'warehouse-1' }) },
      shipmentProvider: {
        findMany: jest.fn().mockResolvedValue([{ id: 'provider-1', code: 'MOCK' }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'provider-1', code: 'MOCK' }),
      },
      shippingProvider: {
        upsert: jest.fn().mockResolvedValue({ id: 'pricing-provider-1', code: 'MOCK', name: 'AMOS Mock Courier' }),
      },
      storeShippingProvider: {
        findMany: jest.fn().mockResolvedValue([
          { shippingProvider: { code: 'MOCK' } },
        ]),
        findFirst: jest.fn().mockResolvedValue({ id: 'store-provider-1' }),
        upsert: jest.fn().mockResolvedValue({
          id: 'store-provider-1', storeId: 'store-1', isActive: true, isDefault: false,
          shippingProvider: { id: 'pricing-provider-1', code: 'MOCK', name: 'AMOS Mock Courier' },
        }),
      },
      courierAccount: {
        findMany: jest.fn().mockResolvedValue([account]),
        findFirst: jest.fn().mockResolvedValue(account),
        create: jest.fn().mockResolvedValue(account),
        update: jest.fn().mockResolvedValue(account),
        delete: jest.fn(),
      },
    };
    prisma.$transaction = jest.fn(async (operation: (tx: any) => unknown) => operation(prisma));
    registry = {
      getProviderProfile: jest.fn((code: string) => {
        const normalized = code.toUpperCase();
        if (normalized === 'MOCK') return mockProfile;
        if (normalized === 'YALIDINE') return externalProfile;
        throw new NotFoundException('PROVIDER_NOT_SUPPORTED');
      }),
      findProviderProfile: jest.fn((code: string) => code.toUpperCase() === 'MOCK' ? mockProfile : externalProfile),
      listProviderProfiles: jest.fn().mockReturnValue([mockProfile, externalProfile]),
      assertCapability: jest.fn((code: string, capability: string) => {
        const profile = code === 'MOCK' ? mockProfile : externalProfile;
        if (!profile.capabilities.includes(capability)) throw new BadRequestException('OPERATION_NOT_SUPPORTED');
      }),
    };
    manager = { validateConfiguration: jest.fn().mockResolvedValue(undefined) };
    encryption = {
      encrypt: jest.fn((value: string) => `encrypted:${value}`),
      decrypt: jest.fn().mockReturnValue('{}'),
    };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    service = new CourierAccountsService(
      prisma,
      registry,
      manager,
      encryption,
      { get: jest.fn().mockReturnValue('test') } as any,
      audit,
    );
  });

  it('returns registry truth without claiming external capabilities or mappings', async () => {
    const providers = await service.listProviders('tenant-1', 'store-1');
    expect(providers).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: 'MOCK', verificationStatus: 'VERIFIED_INTERNAL', handoffAvailable: true,
        locationMapping: expect.objectContaining({ status: 'PRISMA_GATE_REQUIRED' }),
      }),
      expect.objectContaining({
        code: 'YALIDINE', verificationStatus: 'UNVERIFIED_EXTERNAL',
        capabilities: [], handoffAvailable: false,
      }),
    ]));
  });

  it('explicitly enables only a verified canonical provider without rates or defaults', async () => {
    await expect(service.enableProviderForStore('tenant-1', 'store-1', 'user-1', 'MOCK'))
      .resolves.toMatchObject({ code: 'MOCK', isActive: true, isDefault: false });
    expect(prisma.shippingProvider.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { code: 'MOCK' },
      create: expect.objectContaining({ code: 'MOCK', isActive: true }),
    }));
    expect(prisma.storeShippingProvider.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        tenantId: 'tenant-1', storeId: 'store-1', isActive: true, isDefault: false,
      }),
    }));
    expect(JSON.stringify(prisma.storeShippingProvider.upsert.mock.calls)).not.toContain('rates');
  });

  it('rejects Store enablement for an unverified external provider', async () => {
    await expect(service.enableProviderForStore('tenant-1', 'store-1', 'user-1', 'YALIDINE'))
      .rejects.toThrow('OPERATION_NOT_SUPPORTED');
    expect(prisma.shippingProvider.upsert).not.toHaveBeenCalled();
  });

  it('lists accounts through tenant + Store Warehouse ownership and never returns secrets', async () => {
    const result = await service.listAccounts('tenant-1', 'store-1');
    expect(prisma.courierAccount.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        tenantId: 'tenant-1',
        warehouse: { is: { tenantId: 'tenant-1', storeId: 'store-1' } },
      },
    }));
    expect(result[0]).toMatchObject({ configured: true, handoffEligible: true });
    expect(result[0]).not.toHaveProperty('apiCredentials');
    expect(JSON.stringify(result[0])).not.toContain('encrypted');
  });

  it('rejects cross-Store account reads without a fallback', async () => {
    prisma.courierAccount.findFirst.mockResolvedValue(null);
    await expect(service.getAccount('tenant-1', 'store-2', 'account-1'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.courierAccount.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'account-1', tenantId: 'tenant-1',
        warehouse: { is: { tenantId: 'tenant-1', storeId: 'store-2' } },
      }),
    }));
  });

  it('creates one explicitly Warehouse-bound MOCK account with encrypted credentials', async () => {
    await service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'mock', warehouseId: 'warehouse-1', name: ' MOCK Account ', enabled: true,
    });
    expect(prisma.warehouse.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'warehouse-1', tenantId: 'tenant-1', storeId: 'store-1',
        isActive: true, deletedAt: null,
      },
      select: { id: true },
    });
    expect(encryption.encrypt).toHaveBeenCalledWith('{}');
    expect(prisma.courierAccount.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tenantId: 'tenant-1', providerId: 'provider-1', warehouseId: 'warehouse-1',
        name: 'MOCK Account', enabled: true,
      }),
    }));
  });

  it('rejects a Warehouse outside the Store before account creation', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    await expect(service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'MOCK', warehouseId: 'warehouse-foreign', name: 'Account', enabled: false,
    })).rejects.toThrow('WAREHOUSE_ACCOUNT_MISMATCH');
    expect(prisma.courierAccount.create).not.toHaveBeenCalled();
  });

  it('rejects unsupported providers before persistence', async () => {
    await expect(service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'UNKNOWN', warehouseId: 'warehouse-1', name: 'Account', enabled: false,
    })).rejects.toThrow('PROVIDER_NOT_SUPPORTED');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('allows only a disabled, unconfigured placeholder for an unverified external provider', async () => {
    prisma.shipmentProvider.findFirst.mockResolvedValue({ id: 'provider-y', code: 'YALIDINE' });
    prisma.courierAccount.create.mockResolvedValue({
      ...account,
      id: 'account-y', providerId: 'provider-y', enabled: false,
      provider: { id: 'provider-y', code: 'YALIDINE', name: 'Yalidine', enabled: true },
    });
    await expect(service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'YALIDINE', warehouseId: 'warehouse-1', name: 'Future account', enabled: false,
    })).resolves.toMatchObject({
      enabled: false, configured: false, configurationStatus: 'UNVERIFIED_EXTERNAL',
    });
    await expect(service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'YALIDINE', warehouseId: 'warehouse-1', name: 'Unsafe account', enabled: true,
    })).rejects.toThrow('OPERATION_NOT_SUPPORTED');
  });

  it('rejects credential shapes for unverified providers instead of inventing fields', async () => {
    await expect(service.createAccount('tenant-1', 'store-1', 'user-1', {
      providerCode: 'YALIDINE', warehouseId: 'warehouse-1', name: 'Unsafe account', enabled: false,
      credentials: { apiToken: 'do-not-accept' },
    })).rejects.toThrow('PROVIDER_CONTRACT_UNVERIFIED');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps provider immutable and preserves encrypted credentials when omitted on update', async () => {
    await service.updateAccount('tenant-1', 'store-1', 'user-1', 'account-1', {
      name: 'Renamed', enabled: true,
    });
    const data = prisma.courierAccount.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('providerId');
    expect(data.apiCredentials).toBeUndefined();
  });

  it('disables rather than deletes an account and removes handoff eligibility', async () => {
    prisma.courierAccount.update.mockResolvedValue({ ...account, enabled: false });
    const result = await service.disableAccount('tenant-1', 'store-1', 'user-1', 'account-1');
    expect(result).toMatchObject({ enabled: false, handoffEligible: false });
    expect(prisma.courierAccount.delete).not.toHaveBeenCalled();
  });

  it('tests credentials only through a verified capability and returns no credential data', async () => {
    const result = await service.testCredentials('tenant-1', 'store-1', 'account-1');
    expect(registry.assertCapability).toHaveBeenCalledWith('MOCK', 'TEST_CREDENTIALS');
    expect(manager.validateConfiguration).toHaveBeenCalledWith('MOCK', expect.objectContaining({
      tenantId: 'tenant-1', credentials: {},
    }));
    expect(result).toMatchObject({ ok: true, providerCode: 'MOCK', status: 'CONFIGURED' });
    expect(JSON.stringify(result)).not.toContain('credential');
  });
});
