import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StoreAccessGuard } from './store-access.guard';

function context(user: Record<string, unknown>, storeId = 'store-1', query: Record<string, unknown> = {}) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, params: storeId ? { storeId } : {}, query }),
    }),
  } as never;
}

describe('StoreAccessGuard', () => {
  it('requires an explicit access row even when a legacy role field says OWNER', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-1' }) },
      userStoreAccess: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new StoreAccessGuard(prisma as never);

    await expect(guard.canActivate(context({
      userId: 'user-1',
      membershipId: 'membership-1',
      tenantId: 'tenant-1',
      role: 'OWNER',
      isSuperAdmin: false,
    }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not grant a tenant ADMIN role an implicit Store bypass', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-1' }) },
      userStoreAccess: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new StoreAccessGuard(prisma as never);
    await expect(guard.canActivate(context({
      userId: 'user-1', membershipId: 'membership-1', tenantId: 'tenant-1',
      role: 'ADMIN', isSuperAdmin: false,
    }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('hides a Store owned by another tenant before checking access rows', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-2' }) },
      userStoreAccess: { findUnique: jest.fn() },
    };
    const guard = new StoreAccessGuard(prisma as never);
    await expect(guard.canActivate(context({
      userId: 'user-1', membershipId: 'membership-1', tenantId: 'tenant-1',
      isSuperAdmin: false,
    }))).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.userStoreAccess.findUnique).not.toHaveBeenCalled();
  });

  it('enforces an explicit Store supplied as a query parameter on compatibility routes', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-1' }) },
      userStoreAccess: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new StoreAccessGuard(prisma as never);

    await expect(guard.canActivate(context({
      userId: 'user-1',
      membershipId: 'membership-1',
      tenantId: 'tenant-1',
      isSuperAdmin: false,
    }, '', { storeId: 'store-query-1' }))).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.store.findUnique).toHaveBeenCalledWith({
      where: { id: 'store-query-1' },
      select: { tenantId: true },
    });
  });

  it('allows the exact membership/store assignment', async () => {
    const prisma = {
      store: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-1' }) },
      userStoreAccess: { findUnique: jest.fn().mockResolvedValue({ id: 'access-1' }) },
    };
    const guard = new StoreAccessGuard(prisma as never);

    await expect(guard.canActivate(context({
      userId: 'user-1',
      membershipId: 'membership-1',
      tenantId: 'tenant-1',
      isSuperAdmin: false,
    }))).resolves.toBe(true);
    expect(prisma.userStoreAccess.findUnique).toHaveBeenCalledWith({
      where: {
        membershipId_storeId: { membershipId: 'membership-1', storeId: 'store-1' },
      },
    });
  });
});
