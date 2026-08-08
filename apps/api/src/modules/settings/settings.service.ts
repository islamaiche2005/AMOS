import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GeneralSettingsDto,
  StoreSettingsDto,
  OrderSettingsDto,
  ShippingSettingsDto,
  NotificationSettingsDto
} from './dto/settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(tenantId: string, storeId?: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, domain: true, logoUrl: true, settings: true }
    });

    if (!tenant) throw new NotFoundException('Tenant not found');

    let store = null;
    if (storeId) {
      store = await this.prisma.store.findFirst({
        where: { id: storeId, tenantId },
        select: { name: true, url: true, logoUrl: true, settings: true }
      });
    }

    // Merge logic: Top level properties shadow the JSON configuration
    const tenantSettings = (tenant.settings as Record<string, any>) || {};
    const storeSettings = (store?.settings as Record<string, any>) || {};

    return {
      general: {
        storeName: tenant.name,
        companyName: tenant.name,
        currency: 'DZD', // default fallback
        timeZone: 'UTC',
        language: 'en',
        ...tenantSettings.general,
      },
      store: {
        logoUrl: store?.logoUrl || tenant.logoUrl,
        storeEmail: '',
        storePhone: '',
        storeAddress: '',
        supportEmail: '',
        ...tenantSettings.store,
        ...storeSettings.store,
        ...(store?.name && { storeName: store.name }),
      },
      orders: {
        defaultOrderStatus: 'PENDING',
        autoConfirmation: false,
        autoReservation: true,
        orderNumberPrefix: 'ORD-',
        ...tenantSettings.orders,
        ...storeSettings.orders,
      },
      shipping: {
        defaultShippingCompany: '',
        defaultShippingMethod: '',
        defaultPackagingCost: 0,
        defaultConfirmationCost: 0,
        ...tenantSettings.shipping,
        ...storeSettings.shipping,
      },
      notifications: {
        emailNotifications: true,
        telegramNotifications: false,
        browserNotifications: true,
        ...tenantSettings.notifications,
      }
    };
  }

  async updateGeneralSettings(tenantId: string, dto: GeneralSettingsDto) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const currentSettings = (tenant.settings as Record<string, any>) || {};

    // Update top level
    const updateData: any = {};
    if (dto.companyName || dto.storeName) {
      updateData.name = dto.companyName || dto.storeName;
    }

    // Update JSON
    const mergedGeneral = { ...currentSettings.general, ...dto };
    updateData.settings = { ...currentSettings, general: mergedGeneral };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
    });

    return { success: true, settings: updateData.settings };
  }

  async updateStoreSettings(tenantId: string, storeId: string | undefined, dto: StoreSettingsDto) {
    if (storeId) {
      const store = await this.prisma.store.findFirst({ where: { id: storeId, tenantId } });
      if (!store) throw new NotFoundException('Store not found');

      const currentSettings = (store.settings as Record<string, any>) || {};
      const updateData: any = {};
      
      if (dto.logoUrl) updateData.logoUrl = dto.logoUrl;

      const mergedStore = { ...currentSettings.store, ...dto };
      updateData.settings = { ...currentSettings, store: mergedStore };

      await this.prisma.store.update({
        where: { id: storeId },
        data: updateData,
      });

      return { success: true };
    } else {
      // Apply to tenant if no store specified
      const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
      const currentSettings = (tenant!.settings as Record<string, any>) || {};
      
      const updateData: any = {};
      if (dto.logoUrl) updateData.logoUrl = dto.logoUrl;

      const mergedStore = { ...currentSettings.store, ...dto };
      updateData.settings = { ...currentSettings, store: mergedStore };

      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: updateData,
      });
      return { success: true };
    }
  }

  async updateOrderSettings(tenantId: string, storeId: string | undefined, dto: OrderSettingsDto) {
    return this.patchJsonSection(tenantId, storeId, 'orders', dto);
  }

  async updateShippingSettings(tenantId: string, storeId: string | undefined, dto: ShippingSettingsDto) {
    return this.patchJsonSection(tenantId, storeId, 'shipping', dto);
  }

  async updateNotificationSettings(tenantId: string, storeId: string | undefined, dto: NotificationSettingsDto) {
    // Notifications generally apply to the Tenant layer
    return this.patchJsonSection(tenantId, undefined, 'notifications', dto);
  }

  private async patchJsonSection(tenantId: string, storeId: string | undefined, section: string, dto: any) {
    if (storeId) {
      const store = await this.prisma.store.findFirst({ where: { id: storeId, tenantId } });
      if (!store) throw new NotFoundException('Store not found');

      const currentSettings = (store.settings as Record<string, any>) || {};
      const mergedSection = { ...currentSettings[section], ...dto };
      const newSettings = { ...currentSettings, [section]: mergedSection };

      await this.prisma.store.update({
        where: { id: storeId },
        data: { settings: newSettings },
      });
    } else {
      const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
      if (!tenant) throw new NotFoundException('Tenant not found');

      const currentSettings = (tenant.settings as Record<string, any>) || {};
      const mergedSection = { ...currentSettings[section], ...dto };
      const newSettings = { ...currentSettings, [section]: mergedSection };

      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { settings: newSettings },
      });
    }
    return { success: true };
  }
}
