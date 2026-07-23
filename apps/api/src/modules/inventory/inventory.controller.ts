import { Controller, Get, Post, Body, Param, Inject, Query, ParseIntPipe, DefaultValuePipe, UseGuards } from '@nestjs/common';
import { InventoryApplicationService } from './application/interfaces/inventory-application-service.interface';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { ReserveStockDto } from './dto/reserve-stock.dto';
import { ReleaseReservationDto } from './dto/release-reservation.dto';
import { CommitReservationDto } from './dto/commit-reservation.dto';
import { InventoryResult, StockAvailabilityResult } from './application/results/inventory-application.results';
import { randomUUID } from 'crypto';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller()
// TODO: Future Multi-Tenancy extraction (TenantId from token)
// TODO: OpenAPI Swagger decorators
export class InventoryController {
  constructor(
    @Inject('InventoryApplicationService')
    private readonly applicationService: InventoryApplicationService,
  ) {}

  @Post('products/:variantId/inventory')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async createInventory(
    @Param('variantId') variantId: string,
    @Body() dto: CreateInventoryDto
  ): Promise<InventoryResult> {
    // Controller generates the ID for the new resource, bridging HTTP and App layers
    const id = randomUUID();
    return this.applicationService.createInventory(id, { ...dto, variantId });
  }

  @Post('inventory/:id/adjust')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async adjustStock(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto
  ): Promise<InventoryResult> {
    return this.applicationService.adjustStock(id, dto);
  }

  @Post('inventory/:id/reserve')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async reserveStock(
    @Param('id') id: string,
    @Body() dto: ReserveStockDto
  ): Promise<InventoryResult> {
    const reservationId = randomUUID();
    return this.applicationService.reserveStock(id, reservationId, dto);
  }

  @Post('inventory/:id/release')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async releaseReservation(
    @Param('id') id: string,
    @Body() dto: ReleaseReservationDto
  ): Promise<InventoryResult> {
    return this.applicationService.releaseReservation(id, dto.reservationId);
  }

  @Post('inventory/:id/commit')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async commitReservation(
    @Param('id') id: string,
    @Body() dto: CommitReservationDto
  ): Promise<InventoryResult> {
    return this.applicationService.commitReservation(id, dto.reservationId);
  }

  @Get('inventory/:id')
  @RequirePermissions(Permissions.INVENTORY_READ)
  async getInventory(@Param('id') id: string): Promise<InventoryResult> {
    return this.applicationService.getInventory(id);
  }

  @Get('inventory/variant/:variantId')
  @RequirePermissions(Permissions.INVENTORY_READ)
  async getInventoryByVariant(@Param('variantId') variantId: string): Promise<InventoryResult[]> {
    return this.applicationService.getInventoryByVariant(variantId);
  }

  @Get('inventory/availability/:variantId')
  @RequirePermissions(Permissions.INVENTORY_READ)
  async getStockAvailability(
    @Param('variantId') variantId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('quantity', new DefaultValuePipe(1), ParseIntPipe) quantity: number
  ): Promise<StockAvailabilityResult> {
    return this.applicationService.getStockAvailability(variantId, warehouseId, quantity);
  }
}