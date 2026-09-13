import { GUARDS_METADATA, PATH_METADATA, VERSION_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import {
  CommunesController,
  PlatformLocationReferenceController,
} from './provider-location-reference.controller';

describe('P1-20B location reference authorization boundary', () => {
  it('exposes canonical versioned read routes without a Store scope', () => {
    expect(Reflect.getMetadata(PATH_METADATA, CommunesController)).toBe('wilayas/:wilayaId/communes');
    expect(Reflect.getMetadata(VERSION_METADATA, CommunesController)).toBe('1');
    expect(Reflect.getMetadata(PATH_METADATA, PlatformLocationReferenceController))
      .toBe('platform/shipping/location-reference');
  });

  it('requires shipping.read for Commune reads and shipping.manage for global mappings', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, CommunesController.prototype.list))
      .toEqual([Permissions.SHIPPING_READ]);
    for (const handler of [
      PlatformLocationReferenceController.prototype.listProviderWilayaMappings,
      PlatformLocationReferenceController.prototype.listProviderCommuneMappings,
      PlatformLocationReferenceController.prototype.listPickupPoints,
    ]) {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handler))
        .toEqual([Permissions.SHIPPING_MANAGE]);
    }
  });

  it('uses permission guards but never grants global reference access from StoreAccess', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, PlatformLocationReferenceController);
    expect(guards).toContain(PermissionGuard);
    expect(guards).not.toContain(StoreAccessGuard);
  });
});
