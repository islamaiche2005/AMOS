import { Controller, Get, Post, Body, Patch, Param, UseGuards } from '@nestjs/common';
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';

@Controller('stores/:storeId/warehouses')
@UseGuards(TenantGuard, StoreAccessGuard, PermissionGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Post()
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  create(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Body() createWarehouseDto: CreateWarehouseDto,
  ) {
    return this.warehousesService.create(user.tenantId as string, storeId as string, createWarehouseDto);
  }

  @Get()
  @RequirePermissions(Permissions.INVENTORY_READ)
  findAll(@CurrentUser() user: Record<string, unknown>, @Param('storeId') storeId: string) {
    return this.warehousesService.findAll(user.tenantId as string, storeId as string);
  }

  @Get(':id')
  @RequirePermissions(Permissions.INVENTORY_READ)
  findOne(@CurrentUser() user: Record<string, unknown>, @Param('storeId') storeId: string, @Param('id') id: string) {
    return this.warehousesService.findOne(user.tenantId as string, storeId as string, id);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  update(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() updateWarehouseDto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.update(user.tenantId as string, storeId as string, id, updateWarehouseDto);
  }
}
