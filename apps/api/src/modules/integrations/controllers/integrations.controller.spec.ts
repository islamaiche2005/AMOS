import { IntegrationsController } from './integrations.controller';

describe('IntegrationsController credential response', () => {
  it('returns only safe account metadata after authentication', async () => {
    const connector: any = { authenticate: jest.fn().mockResolvedValue({ accessToken: 'plain-token', refreshToken: 'plain-refresh', accountId: 'account-1' }) };
    const registry: any = { get: jest.fn().mockReturnValue(connector), getAll: jest.fn() };
    const manager: any = { saveCredential: jest.fn().mockResolvedValue({ id: 'credential-1', tenantId: 'tenant-1', accountId: 'account-1' }) };
    const controller = new IntegrationsController(registry, manager, {} as any, {} as any, {} as any);
    const result = await controller.authenticate('meta', {}, { user: { tenantId: 'tenant-1' } });
    expect(JSON.stringify(result)).not.toMatch(/accessToken|refreshToken|plain-token|plain-refresh|v1:/i);
  });
});
