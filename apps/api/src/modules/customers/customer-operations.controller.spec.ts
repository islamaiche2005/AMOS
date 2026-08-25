import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CustomerOperationsController } from './customer-operations.controller';
import { CustomerOperationsQueryDto } from './dto/customer-operations.dto';

describe('CustomerOperationsController', () => {
  it('uses an explicit store route, customer-read RBAC, and all security guards', () => {
    expect(Reflect.getMetadata(PATH_METADATA, CustomerOperationsController)).toBe(
      'stores/:storeId/customers',
    );
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      CustomerOperationsController.prototype.list,
    )).toEqual([Permissions.CUSTOMERS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      CustomerOperationsController.prototype.detail,
    )).toEqual([Permissions.CUSTOMERS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      CustomerOperationsController.prototype.orderHistory,
    )).toEqual([Permissions.CUSTOMERS_READ]);
    expect(Reflect.getMetadata(GUARDS_METADATA, CustomerOperationsController)).toEqual(
      expect.arrayContaining([AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard]),
    );
  });

  it('delegates only the current tenant and explicit store scope', async () => {
    const list = jest.fn().mockResolvedValue({ items: [], meta: { total: 0 } });
    const controller = new CustomerOperationsController({ list } as any);
    const query = plainToInstance(CustomerOperationsQueryDto, { page: 2, limit: 25 });

    await controller.list('tenant-a', 'store-b', query);

    expect(list).toHaveBeenCalledWith('tenant-a', 'store-b', query);
  });

  it('rejects unbounded pagination and oversized search input', async () => {
    const errors = await validate(plainToInstance(CustomerOperationsQueryDto, {
      page: 1,
      limit: 51,
      search: 'x'.repeat(81),
    }));

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['limit', 'search']),
    );
  });
});
