import { Controller, Get, Post, Patch, Body, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { StoresService } from './stores.service';
import { CreateStoreDto } from './dto/create-store.dto';
import { UpdateStoreDto } from './dto/update-store.dto';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permission, TenantRole } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Post()
  @RequirePermissions(Permission.STORES_MANAGE)
  async create(
    @CurrentUser() user: any,
    @Body() createStoreDto: CreateStoreDto,
  ) {
    return this.storesService.create(user.tenantId, user.membershipId, user.role as TenantRole, createStoreDto);
  }

  @Get()
  async findAll(
    @CurrentUser() user: any,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.storesService.findAll(user.tenantId, user.membershipId, user.role as TenantRole, limit, offset);
  }

  @Get(':storeId')
  async findOne(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
  ) {
    // Note: StoreAccessGuard handles permission to access this specific storeId
    return this.storesService.findOne(user.tenantId, storeId);
  }

  @Patch(':storeId')
  @RequirePermissions(Permission.STORES_MANAGE)
  async update(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Body() updateStoreDto: UpdateStoreDto,
  ) {
    return this.storesService.update(user.tenantId, storeId, updateStoreDto);
  }

  @Get(':storeId/settings')
  @RequirePermissions(Permission.SETTINGS_VIEW)
  async getSettings(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
  ) {
    return this.storesService.getSettings(user.tenantId, storeId);
  }

  @Patch(':storeId/settings')
  @RequirePermissions(Permission.SETTINGS_MANAGE)
  async updateSettings(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Body() updateStoreSettingsDto: UpdateStoreSettingsDto,
  ) {
    return this.storesService.updateSettings(user.tenantId, storeId, updateStoreSettingsDto);
  }
}
