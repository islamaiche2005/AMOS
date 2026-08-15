import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ShipmentOperationsQueryDto } from './dto/shipment-operations.dto';
import { ShipmentOperationsController } from './shipment-operations.controller';

describe('ShipmentOperationsController', () => {
  it('uses the explicit store route and required security boundary', () => {
    expect(Reflect.getMetadata(PATH_METADATA, ShipmentOperationsController)).toBe(
      'stores/:storeId/shipments',
    );
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        ShipmentOperationsController.prototype.list,
      ),
    ).toEqual([Permissions.SHIPMENTS_READ]);
    expect(Reflect.getMetadata(GUARDS_METADATA, ShipmentOperationsController)).toEqual(
      expect.arrayContaining([
        AuthGuard,
        TenantGuard,
        PermissionGuard,
        StoreAccessGuard,
      ]),
    );
  });

  it('delegates only the current tenant, explicit store, and validated query', async () => {
    const listForStore = jest.fn().mockResolvedValue({
      items: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    const controller = new ShipmentOperationsController({ listForStore } as any);
    const query = plainToInstance(ShipmentOperationsQueryDto, {
      page: 1,
      limit: 20,
      provider: 'MOCK',
    });

    await expect(
      controller.list('tenant-a', 'store-b', query),
    ).resolves.toMatchObject({ items: [] });
    expect(listForStore).toHaveBeenCalledWith('tenant-a', 'store-b', query);
  });

  it('rejects unbounded pagination and invalid shipment states', async () => {
    const errors = await validate(
      plainToInstance(ShipmentOperationsQueryDto, {
        page: 1,
        limit: 101,
        status: 'PROVIDER_PRIVATE_STATE',
      }),
    );

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['limit', 'status']),
    );
  });
});
