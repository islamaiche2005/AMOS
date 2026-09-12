import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ShipmentOperationsQueryDto, UpdateShipmentStatusDto } from './dto/shipment-operations.dto';
import { ShipmentHandoffDto } from './dto/shipment-handoff.dto';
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
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      ShipmentOperationsController.prototype.handoff,
    )).toEqual([Permissions.SHIPMENTS_CREATE]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      ShipmentOperationsController.prototype.sync,
    )).toEqual([Permissions.SHIPMENTS_UPDATE]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      ShipmentOperationsController.prototype.getForOrder,
    )).toEqual([Permissions.SHIPMENTS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY,
      ShipmentOperationsController.prototype.updateStatus,
    )).toEqual([Permissions.SHIPMENTS_UPDATE]);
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
    const controller = new ShipmentOperationsController(
      { listForStore } as any,
      {} as any,
    );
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

  it('accepts only safe handoff identifiers', async () => {
    const valid = await validate(plainToInstance(ShipmentHandoffDto, {
      orderId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d',
      courierAccountId: '0d2d90c7-686f-4e28-bf87-f1d3adbf6f56',
    }));
    const unsafe = await validate(plainToInstance(ShipmentHandoffDto, {
      orderId: 'order',
      courierAccountId: 'account',
      providerId: 'DHD',
      status: 'DELIVERED',
    }), { whitelist: true, forbidNonWhitelisted: true });
    expect(valid).toHaveLength(0);
    expect(unsafe.map((error) => error.property)).toEqual(
      expect.arrayContaining(['orderId', 'courierAccountId', 'providerId', 'status']),
    );
  });

  it('delegates handoff with server tenant/store/actor scope and no provider payload', async () => {
    const handoff = jest.fn().mockResolvedValue({ id: 'shipment-1' });
    const controller = new ShipmentOperationsController(
      {} as any,
      { handoff } as any,
    );
    const dto = {
      orderId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d',
      courierAccountId: '0d2d90c7-686f-4e28-bf87-f1d3adbf6f56',
    };
    await expect(controller.handoff('tenant-1', 'actor-1', 'store-1', dto))
      .resolves.toEqual({ id: 'shipment-1' });
    expect(handoff).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', storeId: 'store-1', actorId: 'actor-1' },
      dto.orderId,
      dto.courierAccountId,
    );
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

  it('accepts only a canonical manual shipment state', async () => {
    expect(await validate(plainToInstance(UpdateShipmentStatusDto, {
      status: 'IN_TRANSIT',
    }))).toHaveLength(0);
    expect((await validate(plainToInstance(UpdateShipmentStatusDto, {
      status: 'PROVIDER_PRIVATE_STATE',
    }))).map((error) => error.property)).toContain('status');
  });

  it('delegates order reads and manual status with the exact Store scope', async () => {
    const shipments = {
      getShipmentForOrderInStore: jest.fn().mockResolvedValue(null),
      updateShipmentStatusInStore: jest.fn().mockResolvedValue({ id: 'shipment-1' }),
    };
    const controller = new ShipmentOperationsController(shipments as any, {} as any);
    await controller.getForOrder('tenant-1', 'store-1', 'order-1');
    await controller.updateStatus(
      'tenant-1', 'actor-1', 'store-1', 'shipment-1', { status: 'IN_TRANSIT' as any },
    );
    expect(shipments.getShipmentForOrderInStore).toHaveBeenCalledWith(
      'tenant-1', 'store-1', 'order-1',
    );
    expect(shipments.updateShipmentStatusInStore).toHaveBeenCalledWith(
      'tenant-1', 'store-1', 'actor-1', 'shipment-1', 'IN_TRANSIT',
    );
  });
});
