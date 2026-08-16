import { Reflector } from '@nestjs/core';
import { Permissions } from '@amos/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { FulfillmentCenterController } from './fulfillment-center.controller';
import {
  RecordFulfillmentQuantitiesDto,
  ReportFulfillmentShortageDto,
} from './dto/fulfillment-center.dto';
import { FulfillmentShipmentHandoffDto } from '../shipping/dto/shipment-handoff.dto';

describe('FulfillmentCenterController RBAC', () => {
  const permissionsFor = (method: keyof FulfillmentCenterController) =>
    Reflect.getMetadata(
      PERMISSIONS_KEY,
      FulfillmentCenterController.prototype[method],
    );

  it('uses distinct explicit queue, detail, pick, pack, shortage, and transition permissions', () => {
    expect(permissionsFor('list')).toEqual([Permissions.FULFILLMENT_QUEUE_READ]);
    expect(permissionsFor('detail')).toEqual([Permissions.FULFILLMENT_DETAIL_READ]);
    expect(permissionsFor('pick')).toEqual([Permissions.FULFILLMENT_PICK]);
    expect(permissionsFor('pack')).toEqual([Permissions.FULFILLMENT_PACK]);
    expect(permissionsFor('shortage')).toEqual([Permissions.FULFILLMENT_SHORTAGE]);
    expect(permissionsFor('transition')).toEqual([Permissions.FULFILLMENT_TRANSITION]);
    expect(permissionsFor('createShipment')).toEqual([
      Permissions.FULFILLMENT_TRANSITION,
      Permissions.SHIPMENTS_CREATE,
    ]);
  });

  it('fails a pick closed when membership lacks the explicit permission', async () => {
    const authorization = { checkPermissions: jest.fn().mockResolvedValue(false) };
    const guard = new PermissionGuard(new Reflector(), authorization as any);
    const context: any = {
      getHandler: () => FulfillmentCenterController.prototype.pick,
      getClass: () => FulfillmentCenterController,
      switchToHttp: () => ({
        getRequest: () => ({
          user: { isSuperAdmin: false },
          tenantMembership: { id: 'membership-1' },
        }),
      }),
    };
    await expect(guard.canActivate(context)).resolves.toBe(false);
    expect(authorization.checkPermissions).toHaveBeenCalledWith(
      'membership-1',
      false,
      [Permissions.FULFILLMENT_PICK],
    );
  });
});

describe('Fulfillment Center DTO safety', () => {
  it('rejects negative and fractional absolute quantities', async () => {
    const negative = await validate(
      plainToInstance(RecordFulfillmentQuantitiesDto, {
        items: [{ orderItemId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d', quantity: -1 }],
      }),
    );
    const fractional = await validate(
      plainToInstance(RecordFulfillmentQuantitiesDto, {
        items: [{ orderItemId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d', quantity: 1.5 }],
      }),
    );
    expect(negative).not.toHaveLength(0);
    expect(fractional).not.toHaveLength(0);
  });

  it('bounds shortage text and rejects client actor/timestamp fields', async () => {
    const longReason = await validate(
      plainToInstance(ReportFulfillmentShortageDto, {
        orderItemId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d',
        shortageQuantity: 1,
        shortageReason: 'x'.repeat(251),
      }),
    );
    expect(longReason.some((error) => error.property === 'shortageReason')).toBe(true);

    const extraFields = await validate(
      plainToInstance(ReportFulfillmentShortageDto, {
        orderItemId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d',
        shortageQuantity: 1,
        actorId: 'foreign-user',
        shortageReportedAt: '2020-01-01T00:00:00Z',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(extraFields.map((error) => error.property)).toEqual(
      expect.arrayContaining(['actorId', 'shortageReportedAt']),
    );
  });

  it('requires an explicit courier account for shipment handoff', async () => {
    const missing = await validate(plainToInstance(FulfillmentShipmentHandoffDto, {}));
    const valid = await validate(plainToInstance(FulfillmentShipmentHandoffDto, {
      courierAccountId: 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d',
    }));
    expect(missing.map((error) => error.property)).toContain('courierAccountId');
    expect(valid).toHaveLength(0);
  });
});
