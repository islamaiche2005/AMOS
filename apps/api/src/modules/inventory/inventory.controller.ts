import { Controller, Get, Post, Body, Param, Inject, Query, ParseIntPipe, DefaultValuePipe, UseGuards } from '@nestjs/common';
import { InventoryApplicationService } from './application/interfaces/inventory-application-service.interface';
import { CreateInventoryDto } from './dto/create-inventory.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { ReserveStockDto } from './dto/reserve-stock.dto';
import { ReleaseReservationDto } from './dto/release-reservation.dto';
import { CommitReservationDto } from './dto/commit-reservation.dto';
import { InventoryResult, StockAvailabilityResult } from './application/results/inventory-application.results';
import { FindInventoryQuery } from './application/queries/find-inventory.query';
import { FindInventoryMovementsQuery } from './application/queries/find-inventory-movements.query';
import { randomUUID } from 'crypto';
import { MovementType } from './domain/enums/movement-type.enum';
import { InventoryReferenceType } from './domain/enums/inventory-reference-type.enum';

import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AuditService } from '../audit/audit.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';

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
    private readonly findInventoryQuery: FindInventoryQuery,
    private readonly findInventoryMovementsQuery: FindInventoryMovementsQuery,
    private readonly auditService: AuditService,
  ) {}

  @Post('products/:variantId/inventory')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async createInventory(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('variantId') variantId: string,
    @Body() dto: CreateInventoryDto
  ): Promise<InventoryResult> {
    // Controller generates the ID for the new resource, bridging HTTP and App layers
    const id = randomUUID();
    const result = await this.applicationService.createInventory(id, { ...dto, variantId, tenantId });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Inventory',
      action: 'inventory.create',
      entityType: 'Inventory',
      entityId: id,
      after: result,
    });

    return result;
  }

  @Post('inventory/:id/adjust')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async adjustStock(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @CurrentUser('membershipId') membershipId: string,
    @Param('id') id: string,
    @Body() dto: AdjustStockDto
  ): Promise<InventoryResult> {
    const result = await this.applicationService.adjustStock(id, {
      type: MovementType.ADJUSTMENT,
      quantityChange: dto.quantityChange,
      referenceType: InventoryReferenceType.SYSTEM,
      reason: dto.reason,
      actorId: membershipId,
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Inventory',
      action: 'inventory.adjust',
      entityType: 'Inventory',
      entityId: id,
      metadata: { change: dto.quantityChange, reason: dto.reason, note: dto.note },
      after: result,
    });

    return result;
  }

  @Post('inventory/:id/reserve')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async reserveStock(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @CurrentUser('membershipId') membershipId: string,
    @Param('id') id: string,
    @Body() dto: ReserveStockDto
  ): Promise<InventoryResult> {
    const reservationId = randomUUID();
    const result = await this.applicationService.reserveStock(id, reservationId, {
      referenceType: InventoryReferenceType.ORDER,
      referenceId: dto.referenceId,
      quantity: dto.quantity,
      expiresAt: dto.expiresAt,
      actorId: membershipId,
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Inventory',
      action: 'inventory.reserve',
      entityType: 'Inventory',
      entityId: id,
      metadata: { reservationId, quantity: dto.quantity, reference: dto.referenceId },
      after: result,
    });

    return result;
  }

  @Post('inventory/:id/release')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async releaseReservation(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @CurrentUser('membershipId') membershipId: string,
    @Param('id') id: string,
    @Body() dto: ReleaseReservationDto
  ): Promise<InventoryResult> {
    const result = await this.applicationService.releaseReservation(id, dto.reservationId, { actorId: membershipId });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Inventory',
      action: 'inventory.release',
      entityType: 'Inventory',
      entityId: id,
      metadata: { reservationId: dto.reservationId },
      after: result,
    });

    return result;
  }

  @Post('inventory/:id/commit')
  @RequirePermissions(Permissions.INVENTORY_MANAGE)
  async commitReservation(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @CurrentUser('membershipId') membershipId: string,
    @Param('id') id: string,
    @Body() dto: CommitReservationDto
  ): Promise<InventoryResult> {
    const result = await this.applicationService.commitReservation(id, dto.reservationId, { actorId: membershipId });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Inventory',
      action: 'inventory.commit',
      entityType: 'Inventory',
      entityId: id,
      metadata: { reservationId: dto.reservationId },
      after: result,
    });

    return result;
  }

  @Get('inventory')
  @RequirePermissions(Permissions.INVENTORY_READ)
  async getInventoryList(
    @CurrentTenant() tenantId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('search') search?: string,
    @Query('status') status?: string
  ) {
    return this.findInventoryQuery.execute({ tenantId, page, limit, search, status });
  }

  @Get('inventory/:id/movements')
  @RequirePermissions(Permissions.INVENTORY_READ)
  async getInventoryMovements(
    @CurrentTenant() tenantId: string,
    @Param('id') inventoryId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number
  ) {
    return this.findInventoryMovementsQuery.execute({ tenantId, inventoryId, page, limit });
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
    @CurrentTenant() tenantId: string,
    @Param('variantId') variantId: string,
    @Query('warehouseId') warehouseId: string,
    @Query('quantity', new DefaultValuePipe(1), ParseIntPipe) quantity: number
  ): Promise<StockAvailabilityResult> {
    return this.applicationService.getStockAvailability(tenantId, variantId, warehouseId, quantity);
  }
}