import { Controller, Get, Post, Patch, Body, Param, Query } from '@nestjs/common';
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
    @CurrentUser() user: Record<string, unknown>,
    @Body() createStoreDto: CreateStoreDto,
  ) {
    return this.storesService.create(user.tenantId as string, user.membershipId as string, user.role as TenantRole, createStoreDto);
  }

  @Get()
  async findAll(
    @CurrentUser() user: Record<string, unknown>,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.storesService.findAll(user.tenantId as string, user.membershipId as string, user.role as TenantRole, limit, offset);
  }

  @Get(':storeId')
  async findOne(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
  ) {
    // Note: StoreAccessGuard handles permission to access this specific storeId
    return this.storesService.findOne(user.tenantId as string, storeId as string);
  }

  @Patch(':storeId')
  @RequirePermissions(Permission.STORES_MANAGE)
  async update(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() updateStoreDto: UpdateStoreDto,
  ) {
    return this.storesService.update(user.tenantId as string, storeId as string, updateStoreDto);
  }

  @Get(':storeId/settings')
  @RequirePermissions(Permission.SETTINGS_VIEW)
  async getSettings(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
  ) {
    return this.storesService.getSettings(user.tenantId as string, storeId as string);
  }

  @Patch(':storeId/settings')
  @RequirePermissions(Permission.SETTINGS_MANAGE)
  async updateSettings(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() updateStoreSettingsDto: UpdateStoreSettingsDto,
  ) {
    return this.storesService.updateSettings(user.tenantId as string, storeId as string, updateStoreSettingsDto);
  }
}
