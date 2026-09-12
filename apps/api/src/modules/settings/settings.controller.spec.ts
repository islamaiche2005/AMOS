import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { SettingsController } from './settings.controller';

describe('SettingsController authorization', () => {
  it('enforces permission and explicit Store access on settings routes', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, SettingsController)).toEqual(
      expect.arrayContaining([PermissionGuard, StoreAccessGuard]),
    );
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, SettingsController.prototype.getSettings,
    )).toEqual([Permissions.SETTINGS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, SettingsController.prototype.updateShippingSettings,
    )).toEqual([Permissions.SETTINGS_MANAGE]);
  });

  it('delegates shipping settings with the exact query Store ID', async () => {
    const service = {
      updateShippingSettings: jest.fn().mockResolvedValue({}),
    };
    const controller = new SettingsController(service as any);
    await controller.updateShippingSettings(
      { tenantId: 'tenant-1' }, 'store-1', { defaultShippingCompany: 'MOCK' },
    );
    expect(service.updateShippingSettings).toHaveBeenCalledWith(
      'tenant-1', 'store-1', { defaultShippingCompany: 'MOCK' },
    );
  });
});
