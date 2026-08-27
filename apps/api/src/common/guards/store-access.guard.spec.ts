import { ForbiddenException } from '@nestjs/common';
import { StoreAccessGuard } from './store-access.guard';

function context(user: Record<string, unknown>, storeId = 'store-1') {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, params: { storeId } }),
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
