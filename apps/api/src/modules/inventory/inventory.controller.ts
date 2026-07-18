import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { ReceiveInventoryDto } from './dto/receive-inventory.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';
import { UpdateInventorySettingsDto } from './dto/update-inventory-settings.dto';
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
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('barcode') barcode: string,
  ) {
    return this.inventoryService.findByBarcode(user.tenantId as string, storeId as string, barcode);
  }

  @Get('warehouses/:warehouseId/inventory')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  findAll(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
  ) {
    return this.inventoryService.findAll(user.tenantId as string, storeId as string, warehouseId);
  }

  @Get('warehouses/:warehouseId/inventory/:variantId')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  findOne(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
  ) {
    return this.inventoryService.findOne(user.tenantId as string, storeId as string, warehouseId, variantId);
  }

  @Get('warehouses/:warehouseId/movements')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  getMovements(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
  ) {
    return this.inventoryService.getMovements(user.tenantId as string, storeId as string, warehouseId);
  }

  @Get('warehouses/:warehouseId/movements/:movementId')
  @RequirePermissions(Permission.INVENTORY_VIEW)
  getMovementById(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('movementId') movementId: string,
  ) {
    return this.inventoryService.getMovementById(user.tenantId as string, storeId as string, warehouseId, movementId);
  }

  @Post('warehouses/:warehouseId/inventory/:variantId/receive')
  @RequirePermissions(Permission.INVENTORY_MANAGE)
  receiveStock(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
    @Body() dto: ReceiveInventoryDto,
  ) {
    return this.inventoryService.receiveStock(
      user.tenantId as string, storeId as string, warehouseId, variantId, dto, user.membershipId as string
    );
  }

  @Post('warehouses/:warehouseId/inventory/:variantId/adjust')
  @RequirePermissions(Permission.INVENTORY_MANAGE)
  adjustStock(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
    @Body() dto: AdjustInventoryDto,
  ) {
    return this.inventoryService.adjustStock(
      user.tenantId as string, storeId as string, warehouseId, variantId, dto, user.membershipId as string
    );
  }

  @Post('warehouses/:warehouseId/inventory/:variantId/settings')
  @RequirePermissions(Permission.INVENTORY_MANAGE)
  updateSettings(
    @CurrentUser() user: Record<string, unknown>,
    @Param('storeId') storeId: string,
    @Param('warehouseId') warehouseId: string,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateInventorySettingsDto,
  ) {
    return this.inventoryService.updateSettings(
      user.tenantId as string, storeId, warehouseId, variantId, dto
    );
  }
}
