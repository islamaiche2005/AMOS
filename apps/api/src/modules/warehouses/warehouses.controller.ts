import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { QueryWarehouseDto } from './dto/query-warehouse.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { Permissions } from '@amos/shared';

@ApiTags('Warehouses')
@ApiBearerAuth()
@Controller('stores/:storeId/warehouses')
@UseGuards(AuthGuard, TenantGuard, StoreAccessGuard, PermissionGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  private scope(tenantId: string, storeId: string, user: any) {
    return {
      tenantId,
      storeId,
      userId: user.userId,
      membershipId: user.membershipId,
    };
  }

  @Post()
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() createWarehouseDto: CreateWarehouseDto,
  ) {
    return this.warehousesService.create(this.scope(tenantId, storeId, user), createWarehouseDto);
  }

  @Get()
  @RequirePermissions(Permissions.INVENTORY_READ)
  findAll(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: QueryWarehouseDto,
  ) {
    return this.warehousesService.findAll(this.scope(tenantId, storeId, user), query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.INVENTORY_READ)
  findOne(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.warehousesService.findOne(this.scope(tenantId, storeId, user), id);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateWarehouseDto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.update(this.scope(tenantId, storeId, user), id, updateWarehouseDto);
  }
}
