import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { defaultStorefrontTheme, validateStorefrontTheme } from './storefront-theme.validation';
import { StorefrontThemeService } from './storefront-theme.service';

describe('StorefrontThemeService', () => {
  const tenantId = 'tenant-1';
  const storeId = '11111111-1111-4111-8111-111111111111';
  const store = {
    id: storeId,
    name: 'متجر الاختبار',
    description: 'وصف المتجر',
    settings: { checkout: { allowGuestCheckout: true }, unrelatedSecret: 'must-not-leak' },
    updatedAt: new Date('2026-08-23T10:00:00.000Z'),
  };
  const storeClient = {
    findFirst: jest.fn(),
    updateMany: jest.fn(),
  };
  const prisma = {
    store: storeClient,
    $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback({ store: storeClient })),
  };
  const audit = { logAction: jest.fn().mockResolvedValue(undefined) };
  const service = new StorefrontThemeService(prisma as any, audit as any);

  beforeEach(() => {
    jest.clearAllMocks();
    storeClient.findFirst.mockResolvedValue(store);
    storeClient.updateMany.mockResolvedValue({ count: 1 });
  });

  it('returns a complete safe default when no persisted theme exists', async () => {
    const result = await service.getTheme(tenantId, storeId);
    expect(result.source).toBe('DEFAULT');
    expect(result.theme.themeSchemaVersion).toBe(1);
    expect(result.theme.templates.HOME.sections.map((section) => section.type)).toEqual([
      'HEADER', 'HERO', 'PRODUCT_GRID', 'TEXT', 'BANNER', 'FOOTER',
    ]);
    expect(result.registry.map((entry) => entry.type)).toEqual([
      'HEADER', 'HERO', 'PRODUCT_GRID', 'TEXT', 'BANNER', 'FOOTER',
    ]);
  });

  it('uses only the explicit tenant/store scope and fails closed across tenants', async () => {
    storeClient.findFirst.mockResolvedValue(null);
    await expect(service.getTheme('other-tenant', storeId)).rejects.toThrow(NotFoundException);
    expect(storeClient.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: storeId, tenantId: 'other-tenant', isActive: true, deletedAt: null },
    }));
  });

  it('merges the validated theme into Store.settings without replacing sibling settings', async () => {
    const theme = defaultStorefrontTheme(store);
    await expect(service.saveTheme(tenantId, storeId, 'actor-1', theme)).resolves.toEqual(expect.objectContaining({
      source: 'PERSISTED', theme,
    }));
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(storeClient.updateMany).toHaveBeenCalledWith({
      where: { id: storeId, tenantId, updatedAt: store.updatedAt },
      data: { settings: expect.objectContaining({ checkout: store.settings.checkout, storefrontTheme: theme }) },
    });
    expect(audit.logAction).toHaveBeenCalledWith(expect.objectContaining({ tenantId, storeId, userId: 'actor-1' }));
    const auditPayload = audit.logAction.mock.calls[0][0];
    expect(JSON.stringify(auditPayload)).not.toContain('unrelatedSecret');
    expect(JSON.stringify(auditPayload)).not.toContain('وصف المتجر');
  });

  it('rejects an optimistic concurrency conflict instead of overwriting newer settings', async () => {
    storeClient.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.saveTheme(tenantId, storeId, 'actor-1', defaultStorefrontTheme(store)))
      .rejects.toThrow(ConflictException);
  });

  it('falls back safely for persisted unknown future versions without exposing raw settings', async () => {
    storeClient.findFirst.mockResolvedValue({ ...store, settings: { storefrontTheme: { themeSchemaVersion: 99 }, token: 'hidden' } });
    const result = await service.getTheme(tenantId, storeId);
    expect(result.source).toBe('DEFAULT');
    expect(result.warning).toContain('unsupported version');
    expect(result).not.toHaveProperty('settings');
    expect(JSON.stringify(result)).not.toContain('hidden');
  });
});

describe('storefront theme validation boundary', () => {
  const store = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'متجر', description: null, settings: {},
  };

  it('rejects unknown fields and unknown section versions/types', () => {
    const theme: any = defaultStorefrontTheme(store);
    theme.arbitraryCss = 'body{display:none}';
    expect(() => validateStorefrontTheme(theme, store.id)).toThrow(BadRequestException);

    const badSection: any = defaultStorefrontTheme(store);
    badSection.templates.HOME.sections[1].version = 2;
    expect(() => validateStorefrontTheme(badSection, store.id)).toThrow(/version is unsupported/);
  });

  it('rejects javascript, cross-store links, credentials in media, and arbitrary block fields', () => {
    const javascript: any = defaultStorefrontTheme(store);
    javascript.templates.HOME.sections[1].blocks[0].settings.href = 'javascript:alert(1)';
    expect(() => validateStorefrontTheme(javascript, store.id)).toThrow(/current storefront/);

    const crossStore: any = defaultStorefrontTheme(store);
    crossStore.templates.HOME.sections[0].blocks[0].settings.href = '/store/another-store';
    expect(() => validateStorefrontTheme(crossStore, store.id)).toThrow(/current storefront/);

    const traversal: any = defaultStorefrontTheme(store);
    traversal.templates.HOME.sections[0].blocks[0].settings.href = `/store/${store.id}/../../dashboard`;
    expect(() => validateStorefrontTheme(traversal, store.id)).toThrow(/current storefront/);

    const credentials: any = defaultStorefrontTheme(store);
    credentials.templates.HOME.sections[1].settings.imageUrl = 'https://user:password@example.com/image.jpg';
    expect(() => validateStorefrontTheme(credentials, store.id)).toThrow(/safe image URL/);

    const unknown: any = defaultStorefrontTheme(store);
    unknown.templates.HOME.sections[1].blocks[0].settings.onClick = 'run()';
    expect(() => validateStorefrontTheme(unknown, store.id)).toThrow(/unsupported field/);
  });

  it('supports allowlisted future LTR locales while rejecting inconsistent direction', () => {
    const french = defaultStorefrontTheme(store);
    french.locale = 'fr-DZ';
    french.direction = 'LTR';
    expect(validateStorefrontTheme(french, store.id).direction).toBe('LTR');
    french.direction = 'RTL';
    expect(() => validateStorefrontTheme(french, store.id)).toThrow(/inconsistent/);
  });

  it('enforces bounded arrays, text, product limits, and header/footer structure', () => {
    const tooMany: any = defaultStorefrontTheme(store);
    tooMany.templates.HOME.sections = Array.from({ length: 21 }, (_, index) => ({
      ...tooMany.templates.HOME.sections[1], id: `hero-${index}`,
    }));
    expect(() => validateStorefrontTheme(tooMany, store.id)).toThrow(/at most 20/);

    const badLimit: any = defaultStorefrontTheme(store);
    badLimit.templates.HOME.sections[2].settings.limit = 25;
    expect(() => validateStorefrontTheme(badLimit, store.id)).toThrow(/between 1 and 24/);

    const missingShell: any = defaultStorefrontTheme(store);
    missingShell.templates.CART.sections[0].enabled = false;
    expect(() => validateStorefrontTheme(missingShell, store.id)).toThrow(/HEADER first/);
  });

  it('rejects color tokens that make action text or storefront text unreadable', () => {
    const lowContrastAction = defaultStorefrontTheme(store);
    lowContrastAction.tokens.brand.primary = '#ffffff';
    expect(() => validateStorefrontTheme(lowContrastAction, store.id)).toThrow(/contrast with white/);

    const lowContrastText = defaultStorefrontTheme(store);
    lowContrastText.tokens.brand.surface = '#ffffff';
    lowContrastText.tokens.brand.text = '#fefefe';
    expect(() => validateStorefrontTheme(lowContrastText, store.id)).toThrow(/accessible contrast/);
  });
});
