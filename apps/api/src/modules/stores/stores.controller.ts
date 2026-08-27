import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { StoresService } from './stores.service';
import { CreateStoreDto } from './dto/create-store.dto';
import { UpdateStoreDto } from './dto/update-store.dto';
import { UpdateStoreSettingsDto } from './dto/update-store-settings.dto';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Stores')
@ApiBearerAuth()
@Controller('stores')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Post()
  @RequirePermissions(Permissions.STORES_MANAGE)
  async create(
    @CurrentUser() user: Record<string, unknown>,
    @Body() createStoreDto: CreateStoreDto,
  ) {
    return this.storesService.create(
      user.tenantId as string,
      user.userId as string,
      user.membershipId as string,
      createStoreDto,
    );
  }

  @Get()
  @RequirePermissions(Permissions.STORES_READ)
  async findAll(
    @CurrentUser() user: Record<string, unknown>,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ) {
    const parsedLimit = limitStr ? Number.parseInt(limitStr, 10) : 50;
    const parsedOffset = offsetStr ? Number.parseInt(offsetStr, 10) : 0;
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;
    const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;
    return this.storesService.findAll(
      user.tenantId as string,
      user.membershipId as string,
      limit,
      offset,
    );
  }

  @Get(':storeId')
  @RequirePermissions(Permissions.STORES_READ)
  async findOne(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
  ) {
    // Note: StoreAccessGuard handles permission to access this specific storeId
    return this.storesService.findOne(user.tenantId as string, storeId as string);
  }

  @Patch(':storeId')
  @RequirePermissions(Permissions.STORES_MANAGE)
  async update(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() updateStoreDto: UpdateStoreDto,
  ) {
    return this.storesService.update(user.tenantId as string, user.userId as string, storeId as string, updateStoreDto);
  }

  @Get(':storeId/settings')
  @RequirePermissions(Permissions.SETTINGS_READ)
  async getSettings(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
  ) {
    return this.storesService.getSettings(user.tenantId as string, storeId as string);
  }

  @Patch(':storeId/settings')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updateSettings(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() updateStoreSettingsDto: UpdateStoreSettingsDto,
  ) {
    return this.storesService.updateSettings(user.tenantId as string, user.userId as string, storeId as string, updateStoreSettingsDto);
  }
}
