import { Controller, Get, Post, Body, Param, UseGuards, Query } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { ReceiveInventoryDto } from './dto/receive-inventory.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permission } from '@amos/shared';

@Controller('stores/:storeId')
@UseGuards(TenantGuard, StoreAccessGuard, PermissionGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('catalog/barcode/:barcode')
  @RequirePermissions(Permission.PRODUCTS_VIEW, Permission.INVENTORY_VIEW)
  findByBarcode(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('barcode') barcode: string,
  ) {
    return this.inventoryService.findByBarcode(user.tenantId, storeId, barcode);
  }

  @Get('warehouses/:warehouseId/inventory')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  findAll(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
  ) {
    return this.inventoryService.findAll(user.tenantId, storeId, warehouseId);
  }

  @Get('warehouses/:warehouseId/inventory/:variantId')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  findOne(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
  ) {
    return this.inventoryService.findOne(user.tenantId, storeId, warehouseId, variantId);
  }

  @Get('warehouses/:warehouseId/movements')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  getMovements(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
  ) {
    return this.inventoryService.getMovements(user.tenantId, storeId, warehouseId);
  }

  @Get('warehouses/:warehouseId/movements/:movementId')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  getMovementById(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('movementId') movementId: string,
  ) {
    return this.inventoryService.getMovementById(user.tenantId, storeId, warehouseId, movementId);
  }

  @Post('warehouses/:warehouseId/inventory/:variantId/receive')
  @RequirePermissions(Permission.INVENTORY_MANAGE)
  receiveStock(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
    @Body() dto: ReceiveInventoryDto,
  ) {
    return this.inventoryService.receiveStock(
      user.tenantId, storeId, warehouseId, variantId, dto, user.membershipId
    );
  }

  @Post('warehouses/:warehouseId/inventory/:variantId/adjust')
  @RequirePermissions(Permission.INVENTORY_MANAGE)
  adjustStock(
    @CurrentUser() user: any,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
    @Body() dto: AdjustInventoryDto,
  ) {
    return this.inventoryService.adjustStock(
      user.tenantId, storeId, warehouseId, variantId, dto, user.membershipId
    );
  }
}
