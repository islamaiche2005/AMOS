import { Body, Controller, Get, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { Permissions } from '@amos/shared';
import { SettingsService } from './settings.service';
import {
  GeneralSettingsDto,
  StoreSettingsDto,
  OrderSettingsDto,
  ShippingSettingsDto,
  NotificationSettingsDto
} from './dto/settings.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('settings')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @RequirePermissions(Permissions.SETTINGS_READ)
  async getSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId?: string,
  ) {
    return this.settingsService.getSettings(user.tenantId, storeId);
  }

  @Patch('general')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateGeneralSettings(
    @CurrentUser() user: any,
    @Body() dto: GeneralSettingsDto,
  ) {
    return this.settingsService.updateGeneralSettings(user.tenantId, dto);
  }

  @Patch('store')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateStoreSettings(
    @CurrentUser() user: any,
    @Query('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: StoreSettingsDto,
  ) {
    return this.settingsService.updateStoreSettings(user.tenantId, storeId, dto);
  }

  @Patch('orders')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateOrderSettings(
    @CurrentUser() user: any,
    @Query('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: OrderSettingsDto,
  ) {
    return this.settingsService.updateOrderSettings(user.tenantId, storeId, dto);
  }

  @Patch('shipping')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateShippingSettings(
    @CurrentUser() user: any,
    @Query('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: ShippingSettingsDto,
  ) {
    return this.settingsService.updateShippingSettings(user.tenantId, storeId, dto);
  }

  @Patch('notifications')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateNotificationSettings(
    @CurrentUser() user: any,
    @Query('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: NotificationSettingsDto,
  ) {
    return this.settingsService.updateNotificationSettings(user.tenantId, storeId, dto);
  }
}
