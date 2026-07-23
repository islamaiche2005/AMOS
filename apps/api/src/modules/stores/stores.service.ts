import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStoreDto } from './dto/create-store.dto';
import { UpdateStoreDto } from './dto/update-store.dto';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';
import { TenantRole } from '@amos/shared';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class StoresService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService
  ) {}

  async create(tenantId: string, userId: string, membershipId: string, role: TenantRole, dto: CreateStoreDto) {
    // Validate slug uniqueness for this tenant
    const existing = await this.prisma.store.findUnique({
      where: {
        tenantId_slug: { tenantId, slug: dto.slug },
      },
    });

    if (existing) {
      throw new ConflictException('Store slug is already in use by another store in this tenant');
    }

    return this.prisma.$transaction(async (tx) => {
      const store = await tx.store.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
          logoUrl: dto.logoUrl,
          url: dto.url,
          settings: dto.settings ? (dto.settings as Prisma.InputJsonValue) : Prisma.JsonNull,
          tenantId,
        },
      });

      // If user is not OWNER, grant explicit access to the new store
      if (role !== TenantRole.OWNER) {
        await tx.userStoreAccess.create({
          data: {
            membershipId,
            storeId: store.id,
          },
        });
      }

      this.auditService.logAction({
        tenantId,
        userId,
        storeId: store.id,
        module: 'Stores',
        action: 'stores.create',
        entityType: 'Store',
        entityId: store.id,
        after: store,
      });

      return store;
    });
  }

  async findAll(tenantId: string, membershipId: string, role: TenantRole, limit = 50, offset = 0) {
    // Filter condition: must be in the current tenant.
    // If not OWNER, must have a corresponding UserStoreAccess.
    const where: Prisma.StoreWhereInput = {
      tenantId,
    };

    if (role !== TenantRole.OWNER) {
      where.userAccess = {
        some: { membershipId },
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.store.count({ where }),
    ]);

    return {
      items,
      total,
      limit,
      offset,
    };
  }

  async findOne(tenantId: string, storeId: string) {
    // Explicit tenant boundary: ensure the store belongs to the tenant
    const store = await this.prisma.store.findFirst({
      where: { id: storeId, tenantId },
    });

    if (!store) {
      throw new NotFoundException('Store not found');
    }

    return store;
  }

  async update(tenantId: string, userId: string, storeId: string, dto: UpdateStoreDto) {
    // Explicit tenant boundary
    const before = await this.findOne(tenantId, storeId);

    const store = await this.prisma.store.update({
      where: { id: before.id },
      data: dto as any,
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: store.id,
      module: 'Stores',
      action: 'stores.update',
      entityType: 'Store',
      entityId: store.id,
      before,
      after: store,
    });

    return store;
  }

  async getSettings(tenantId: string, storeId: string) {
    const store = await this.findOne(tenantId, storeId);
    return store.settings || {};
  }

  async updateSettings(tenantId: string, userId: string, storeId: string, dto: UpdateStoreSettingsDto) {
    const store = await this.findOne(tenantId, storeId);

    // Merge existing settings with new settings
    const existingSettings = (store.settings as Record<string, any>) || {};
    
    // Deep merge for settings
    const newSettings = { ...existingSettings };
    
    if (dto.general) newSettings.general = { ...(newSettings.general || {}), ...dto.general };
    if (dto.orders) newSettings.orders = { ...(newSettings.orders || {}), ...dto.orders };
    if (dto.checkout) newSettings.checkout = { ...(newSettings.checkout || {}), ...dto.checkout };
    if (dto.notifications) newSettings.notifications = { ...(newSettings.notifications || {}), ...dto.notifications };

    await this.prisma.store.update({
      where: { id: store.id },
      data: { settings: newSettings as Prisma.InputJsonValue },
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: store.id,
      module: 'Stores',
      action: 'stores.update_settings',
      entityType: 'Store',
      entityId: store.id,
      before: existingSettings,
      after: newSettings,
    });

    return newSettings;
  }
}
