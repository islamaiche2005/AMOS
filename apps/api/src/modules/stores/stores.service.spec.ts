import { ConflictException, ForbiddenException } from '@nestjs/common';
import { StoresService } from './stores.service';

describe('StoresService', () => {
  const auditService = { logAction: jest.fn() };

  afterEach(() => jest.clearAllMocks());

  it('lists only active, non-deleted stores explicitly assigned to the membership', async () => {
    const prisma = {
      store: {
        findMany: jest.fn().mockResolvedValue([{ id: 'store-1', name: 'Default Store' }]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    const service = new StoresService(prisma as never, auditService as never);

    await expect(service.findAll('tenant-1', 'membership-1', 25, 5)).resolves.toEqual({
      items: [{ id: 'store-1', name: 'Default Store' }],
      total: 1,
      limit: 25,
      offset: 5,
    });

    const expectedWhere = {
      tenantId: 'tenant-1',
      isActive: true,
      deletedAt: null,
      userAccess: { some: { membershipId: 'membership-1' } },
    };
    expect(prisma.store.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      take: 25,
      skip: 5,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    expect(prisma.store.count).toHaveBeenCalledWith({ where: expectedWhere });
  });

  it('creates a tenant-scoped store and explicit creator access atomically', async () => {
    const store = { id: 'store-new', tenantId: 'tenant-1', name: 'My Store', slug: 'my-store' };
    const tx = {
      tenantMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1' }) },
      store: { create: jest.fn().mockResolvedValue(store) },
      userStoreAccess: { create: jest.fn().mockResolvedValue({ id: 'access-1' }) },
    };
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const service = new StoresService(prisma as never, auditService as never);

    await expect(service.create(
      'tenant-1',
      'user-1',
      'membership-1',
      { name: 'My Store', slug: 'my-store' },
    )).resolves.toEqual(store);

    expect(tx.tenantMembership.findFirst).toHaveBeenCalledWith({
      where: { id: 'membership-1', tenantId: 'tenant-1', isActive: true },
      select: { id: true },
    });
    expect(tx.store.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 'tenant-1',
        name: 'My Store',
        slug: 'my-store',
        settings: {
          general: { currency: 'DZD', locale: 'ar-DZ', country: 'DZ' },
        },
      }),
    });
    expect(tx.userStoreAccess.create).toHaveBeenCalledWith({
      data: { membershipId: 'membership-1', storeId: 'store-new' },
    });
  });

  it('rejects store creation for a membership outside the active tenant', async () => {
    const tx = {
      tenantMembership: { findFirst: jest.fn().mockResolvedValue(null) },
      store: { create: jest.fn() },
      userStoreAccess: { create: jest.fn() },
    };
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const service = new StoresService(prisma as never, auditService as never);

    await expect(service.create(
      'tenant-1',
      'user-1',
      'membership-other',
      { name: 'My Store', slug: 'my-store' },
    )).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.store.create).not.toHaveBeenCalled();
    expect(tx.userStoreAccess.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate store slug before opening the create transaction', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ id: 'existing' }) },
      $transaction: jest.fn(),
    };
    const service = new StoresService(prisma as never, auditService as never);

    await expect(service.create(
      'tenant-1',
      'user-1',
      'membership-1',
      { name: 'My Store', slug: 'my-store' },
    )).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
