import { IntegrationsController } from './integrations.controller';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ExecutiveDashboardController } from './executive-dashboard.controller';

describe('IntegrationsController credential response', () => {
  it('enforces shared RBAC permissions on integration and executive analytics routes', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, IntegrationsController)).toContain(PermissionGuard);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, IntegrationsController.prototype.getConnectors,
    )).toEqual([Permissions.SETTINGS_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, IntegrationsController.prototype.authenticate,
    )).toEqual([Permissions.SETTINGS_MANAGE]);
    expect(Reflect.getMetadata(GUARDS_METADATA, ExecutiveDashboardController))
      .toContain(PermissionGuard);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, ExecutiveDashboardController.prototype.getTodayMetrics,
    )).toEqual([Permissions.ANALYTICS_READ]);
  });

  it('returns only safe account metadata after authentication', async () => {
    const connector: any = { authenticate: jest.fn().mockResolvedValue({ accessToken: 'plain-token', refreshToken: 'plain-refresh', accountId: 'account-1' }) };
    const registry: any = { get: jest.fn().mockReturnValue(connector), getAll: jest.fn() };
    const manager: any = { saveCredential: jest.fn().mockResolvedValue({ id: 'credential-1', tenantId: 'tenant-1', accountId: 'account-1' }) };
    const controller = new IntegrationsController(registry, manager, {} as any, {} as any, {} as any);
    const result = await controller.authenticate('meta', {}, { user: { tenantId: 'tenant-1' } });
    expect(JSON.stringify(result)).not.toMatch(/accessToken|refreshToken|plain-token|plain-refresh|v1:/i);
  });
});
