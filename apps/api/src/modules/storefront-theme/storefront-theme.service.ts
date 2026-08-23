import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { storefrontSectionRegistryProjection } from './storefront-theme.registry';
import { resolveStorefrontTheme, validateStorefrontTheme } from './storefront-theme.validation';
import { StorefrontThemeStoreIdentity, StorefrontThemeV1 } from './storefront-theme.types';

@Injectable()
export class StorefrontThemeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async scopedStore(client: Pick<PrismaService, 'store'>, tenantId: string, storeId: string) {
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, isActive: true, deletedAt: null },
      select: { id: true, name: true, description: true, settings: true, updatedAt: true },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  resolveForPublicStore(store: StorefrontThemeStoreIdentity): StorefrontThemeV1 {
    return resolveStorefrontTheme(store).theme;
  }

  async getTheme(tenantId: string, storeId: string) {
    const store = await this.scopedStore(this.prisma, tenantId, storeId);
    return {
      ...resolveStorefrontTheme(store),
      registry: storefrontSectionRegistryProjection(),
    };
  }

  async saveTheme(tenantId: string, storeId: string, actorId: string, input: unknown) {
    const result = await this.prisma.$transaction(async (tx) => {
      const store = await this.scopedStore(tx as unknown as PrismaService, tenantId, storeId);
      const theme = validateStorefrontTheme(input, store.id);
      const currentSettings = store.settings && typeof store.settings === 'object' && !Array.isArray(store.settings)
        ? store.settings as Record<string, unknown>
        : {};
      const settings = { ...currentSettings, storefrontTheme: theme } as unknown as Prisma.InputJsonValue;
      const updated = await tx.store.updateMany({
        where: { id: store.id, tenantId, updatedAt: store.updatedAt },
        data: { settings },
      });
      if (updated.count !== 1) throw new ConflictException('Store settings changed; reload before saving the theme');
      return { theme, previous: resolveStorefrontTheme(store) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    void this.audit.logAction({
      tenantId,
      userId: actorId,
      storeId,
      module: 'StorefrontTheme',
      action: 'storefront.theme.update',
      entityType: 'Store',
      entityId: storeId,
      before: { source: result.previous.source, schemaVersion: result.previous.theme.themeSchemaVersion },
      after: {
        source: 'PERSISTED',
        schemaVersion: result.theme.themeSchemaVersion,
        homeSectionIds: result.theme.templates.HOME.sections.map((section) => section.id),
      },
    });

    return { theme: result.theme, source: 'PERSISTED' as const, warning: null };
  }
}
