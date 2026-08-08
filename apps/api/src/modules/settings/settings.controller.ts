import { Controller, Get, Patch, Body, Query, UseGuards } from '@nestjs/common';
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

@Controller('settings')
@UseGuards(AuthGuard, TenantGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  async getSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId?: string,
  ) {
    return this.settingsService.getSettings(user.tenantId, storeId);
  }

  @Patch('general')
  async updateGeneralSettings(
    @CurrentUser() user: any,
    @Body() dto: GeneralSettingsDto,
  ) {
    return this.settingsService.updateGeneralSettings(user.tenantId, dto);
  }

  @Patch('store')
  async updateStoreSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId: string | undefined,
    @Body() dto: StoreSettingsDto,
  ) {
    return this.settingsService.updateStoreSettings(user.tenantId, storeId, dto);
  }

  @Patch('orders')
  async updateOrderSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId: string | undefined,
    @Body() dto: OrderSettingsDto,
  ) {
    return this.settingsService.updateOrderSettings(user.tenantId, storeId, dto);
  }

  @Patch('shipping')
  async updateShippingSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId: string | undefined,
    @Body() dto: ShippingSettingsDto,
  ) {
    return this.settingsService.updateShippingSettings(user.tenantId, storeId, dto);
  }

  @Patch('notifications')
  async updateNotificationSettings(
    @CurrentUser() user: any,
    @Query('storeId') storeId: string | undefined,
    @Body() dto: NotificationSettingsDto,
  ) {
    return this.settingsService.updateNotificationSettings(user.tenantId, storeId, dto);
  }
}
