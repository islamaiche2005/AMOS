import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { StorefrontThemeController } from './storefront-theme.controller';

describe('StorefrontThemeController', () => {
  const service = { getTheme: jest.fn(), saveTheme: jest.fn() };
  const controller = new StorefrontThemeController(service as any);

  beforeEach(() => jest.clearAllMocks());

  it('passes only authenticated tenant/actor and explicit store scope to the service', async () => {
    service.saveTheme.mockResolvedValue({ source: 'PERSISTED' });
    await controller.save('tenant-1', 'actor-1', '11111111-1111-4111-8111-111111111111', { theme: { themeSchemaVersion: 1 } });
    expect(service.saveTheme).toHaveBeenCalledWith(
      'tenant-1', '11111111-1111-4111-8111-111111111111', 'actor-1', { themeSchemaVersion: 1 },
    );
  });

  it('uses the current settings permissions as theme view/manage RBAC equivalents', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, StorefrontThemeController.prototype.get)).toEqual([Permissions.SETTINGS_READ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, StorefrontThemeController.prototype.save)).toEqual([Permissions.SETTINGS_MANAGE]);
  });
});
