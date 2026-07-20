import { Controller, Get, Post, Body, Param, Inject, Query, ParseIntPipe, DefaultValuePipe } from '@nestjs/common';
import { InventoryApplicationService } from './application/interfaces/inventory-application-service.interface';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { ReserveStockDto } from './dto/reserve-stock.dto';
import { ReleaseReservationDto } from './dto/release-reservation.dto';
import { CommitReservationDto } from './dto/commit-reservation.dto';
import { InventoryResult, StockAvailabilityResult } from './application/results/inventory-application.results';
import { randomUUID } from 'crypto';

@Controller()
// TODO: Future AuthGuard integration
// TODO: Future Multi-Tenancy extraction (TenantId from token)
// TODO: OpenAPI Swagger decorators
export class InventoryController {
  constructor(
    @Inject('InventoryApplicationService')
    private readonly applicationService: InventoryApplicationService,
  ) {}

  @Post('api/v1/products/:variantId/inventory')
  // TODO: Permission check (e.g. CanManageInventory)
  async createInventory(
    @Param('variantId') variantId: string,
    @Body() dto: CreateInventoryDto
  ): Promise<InventoryResult> {
    // Controller generates the ID for the new resource, bridging HTTP and App layers
    const id = randomUUID();
    return this.applicationService.createInventory(id, { ...dto, variantId });
  }

  @Post('api/v1/inventory/:id/adjust')
  // TODO: Permission check (e.g. CanAdjustStock)
  async adjustStock(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto
  ): Promise<InventoryResult> {
    return this.applicationService.adjustStock(id, dto);
  }

  @Post('api/v1/inventory/:id/reserve')
  // TODO: System/Internal Permission check (usually called by Orders module)
  async reserveStock(
    @Param('id') id: string,
    @Body() dto: ReserveStockDto
  ): Promise<InventoryResult> {
    const reservationId = randomUUID();
    return this.applicationService.reserveStock(id, reservationId, dto);
  }

  @Post('api/v1/inventory/:id/release')
  // TODO: System/Internal Permission check
  async releaseReservation(
    @Param('id') id: string,
    @Body() dto: ReleaseReservationDto
  ): Promise<InventoryResult> {
    return this.applicationService.releaseReservation(id, dto.reservationId);
  }

  @Post('api/v1/inventory/:id/commit')
  // TODO: System/Internal Permission check
  async commitReservation(
    @Param('id') id: string,
    @Body() dto: CommitReservationDto
  ): Promise<InventoryResult> {
    return this.applicationService.commitReservation(id, dto.reservationId);
  }

  @Get('api/v1/inventory/:id')
  // TODO: Permission check
  async getInventory(@Param('id') id: string): Promise<InventoryResult> {
    return this.applicationService.getInventory(id);
  }

  @Get('api/v1/inventory/variant/:variantId')
  // TODO: Permission check
  async getInventoryByVariant(@Param('variantId') variantId: string): Promise<InventoryResult[]> {
    return this.applicationService.getInventoryByVariant(variantId);
  }

  @Get('api/v1/inventory/availability/:variantId')
  // TODO: Permission check
  async getStockAvailability(
    @Param('variantId') variantId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('quantity', new DefaultValuePipe(1), ParseIntPipe) quantity: number
  ): Promise<StockAvailabilityResult> {
    return this.applicationService.getStockAvailability(variantId, warehouseId, quantity);
  }
}