import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { MarketingController } from './marketing.controller';

describe('MarketingController object authorization', () => {
  it('uses an explicit Store route with authentication, tenant, permission, and Store guards', () => {
    expect(Reflect.getMetadata(PATH_METADATA, MarketingController)).toBe(
      'stores/:storeId/marketing',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, MarketingController)).toEqual(
      expect.arrayContaining([AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard]),
    );
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, MarketingController.prototype.getAnalytics,
    )).toEqual([Permissions.ANALYTICS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, MarketingController.prototype.getPixels,
    )).toEqual([Permissions.SETTINGS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, MarketingController.prototype.createPixel,
    )).toEqual([Permissions.SETTINGS_MANAGE]);
  });

  it('passes the current tenant and route Store to pixel operations', async () => {
    const service = {
      getPixelById: jest.fn().mockResolvedValue({ id: 'pixel-1' }),
      updatePixel: jest.fn().mockResolvedValue({ id: 'pixel-1' }),
      deletePixel: jest.fn().mockResolvedValue({ success: true }),
    };
    const controller = new MarketingController(service as any);
    await controller.getPixel('tenant-1', 'store-1', 'pixel-1');
    await controller.updatePixel('tenant-1', 'store-1', 'pixel-1', { isActive: false });
    await controller.deletePixel('tenant-1', 'store-1', 'pixel-1');
    expect(service.getPixelById).toHaveBeenCalledWith('tenant-1', 'store-1', 'pixel-1');
    expect(service.updatePixel).toHaveBeenCalledWith(
      'tenant-1', 'store-1', 'pixel-1', { isActive: false },
    );
    expect(service.deletePixel).toHaveBeenCalledWith('tenant-1', 'store-1', 'pixel-1');
  });
});
