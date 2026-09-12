import { GUARDS_METADATA, PATH_METADATA, VERSION_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import {
  CourierAccountsController,
  CourierProvidersController,
} from './courier-accounts.controller';
import { UpdateCourierAccountDto } from './dto/courier-account.dto';

describe('Courier account authorization boundary', () => {
  it('uses explicit Store routes with StoreAccess and permission guards', () => {
    expect(Reflect.getMetadata(PATH_METADATA, CourierAccountsController))
      .toBe('stores/:storeId/courier-accounts');
    expect(Reflect.getMetadata(VERSION_METADATA, CourierAccountsController)).toBe('1');
    expect(Reflect.getMetadata(PATH_METADATA, CourierProvidersController))
      .toBe('stores/:storeId/courier-providers');
    for (const controller of [CourierAccountsController, CourierProvidersController]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual(
        expect.arrayContaining([PermissionGuard, StoreAccessGuard]),
      );
    }
  });

  it('uses shipping read/manage permissions independently from StoreAccess', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CourierAccountsController.prototype.list))
      .toEqual([Permissions.SHIPPING_READ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CourierAccountsController.prototype.create))
      .toEqual([Permissions.SHIPPING_MANAGE]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CourierAccountsController.prototype.update))
      .toEqual([Permissions.SHIPPING_MANAGE]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CourierAccountsController.prototype.disable))
      .toEqual([Permissions.SHIPPING_MANAGE]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CourierProvidersController.prototype.enable))
      .toEqual([Permissions.SHIPPING_MANAGE]);
  });

  it('keeps provider type immutable in the update contract', () => {
    expect(new UpdateCourierAccountDto()).not.toHaveProperty('providerCode');
  });
});
