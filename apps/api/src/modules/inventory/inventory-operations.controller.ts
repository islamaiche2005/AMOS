import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  AdjustInventoryDto,
  InventoryMovementQueryDto,
  InventoryOperationsQueryDto,
  ReceiveInventoryDto,
  TransferInventoryOperationDto,
  WarehouseOperationsQueryDto,
} from './dto/inventory-operations.dto';
import { InventoryOperationsService } from './inventory-operations.service';

@ApiTags('Inventory Operations')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller('stores/:storeId/inventory')
export class InventoryOperationsController {
  constructor(private readonly service: InventoryOperationsService) {}

  private scope(tenantId: string, storeId: string, user: any) {
    return {
      tenantId,
      storeId,
      userId: user.userId,
      membershipId: user.membershipId,
    };
  }

  @Get('warehouses')
  @RequirePermissions(Permissions.INVENTORY_READ)
  @ApiOperation({ summary: 'List bounded warehouse inventory summaries for an explicit store' })
  listWarehouses(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: WarehouseOperationsQueryDto,
  ) {
    return this.service.listWarehouses(this.scope(tenantId, storeId, user), query);
  }

  @Get('warehouses/:warehouseId')
  @RequirePermissions(Permissions.INVENTORY_READ)
  warehouseDetail(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('warehouseId', new ParseUUIDPipe()) warehouseId: string,
  ) {
    return this.service.warehouseDetail(this.scope(tenantId, storeId, user), warehouseId);
  }

  @Get()
  @RequirePermissions(Permissions.INVENTORY_READ)
  @ApiOperation({ summary: 'List bounded store- and warehouse-scoped inventory operations' })
  list(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() query: InventoryOperationsQueryDto,
  ) {
    return this.service.list(this.scope(tenantId, storeId, user), query);
  }

  @Post('receipts')
  @RequirePermissions(Permissions.INVENTORY_RECEIVE)
  @ApiOperation({ summary: 'Receive positive stock into an explicit store warehouse' })
  receive(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: ReceiveInventoryDto,
  ) {
    return this.service.receive(this.scope(tenantId, storeId, user), dto);
  }

  @Post('transfers')
  @RequirePermissions(Permissions.INVENTORY_TRANSFER)
  @ApiOperation({ summary: 'Transfer stock atomically between warehouses in the same store' })
  transfer(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: TransferInventoryOperationDto,
  ) {
    return this.service.transfer(this.scope(tenantId, storeId, user), dto);
  }

  @Get(':inventoryId/movements')
  @RequirePermissions(Permissions.INVENTORY_READ)
  movementHistory(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('inventoryId', new ParseUUIDPipe()) inventoryId: string,
    @Query() query: InventoryMovementQueryDto,
  ) {
    return this.service.movementHistory(this.scope(tenantId, storeId, user), inventoryId, query);
  }

  @Post(':inventoryId/adjustments')
  @RequirePermissions(Permissions.INVENTORY_ADJUST)
  @ApiOperation({ summary: 'Record a controlled delta stock adjustment' })
  adjust(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('inventoryId', new ParseUUIDPipe()) inventoryId: string,
    @Body() dto: AdjustInventoryDto,
  ) {
    return this.service.adjust(this.scope(tenantId, storeId, user), inventoryId, dto);
  }

  @Get(':inventoryId')
  @RequirePermissions(Permissions.INVENTORY_READ)
  detail(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('inventoryId', new ParseUUIDPipe()) inventoryId: string,
  ) {
    return this.service.detail(this.scope(tenantId, storeId, user), inventoryId);
  }
}
