import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ReceiveInventoryDto } from './dto/receive-inventory.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';
import { UpdateInventorySettingsDto } from './dto/update-inventory-settings.dto';
import { StockMovementType } from '@amos/shared';
import { AuditAction } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  StockReceivedEvent,
  StockReservedEvent,
  StockReleasedEvent,
  StockAdjustedEvent,
  StockDeductedEvent,
  LowStockDetectedEvent,
  StockReturnedEvent
} from './events/inventory.events';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  async findAll(tenantId: string, storeId: string, warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const levels = await this.prisma.inventoryLevel.findMany({
      where: { tenantId, warehouseId },
      include: {
        productVariant: {
          select: { id: true, sku: true, barcode: true, defaultLowStockThreshold: true, product: { select: { name: true } } },
        },
      },
    });

    return levels.map(level => ({
      ...level,
      availableQuantity: level.quantityOnHand - level.quantityReserved,
      effectiveLowStockThreshold: level.lowStockThreshold !== null ? level.lowStockThreshold : level.productVariant.defaultLowStockThreshold
    }));
  }

  async findOne(tenantId: string, storeId: string, warehouseId: string, variantId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const level = await this.prisma.inventoryLevel.findFirst({
      where: { tenantId, warehouseId, productVariantId: variantId },
      include: { productVariant: { select: { defaultLowStockThreshold: true } } }
    });

    if (!level) throw new NotFoundException('Inventory level not found');
    
    return {
      ...level,
      availableQuantity: level.quantityOnHand - level.quantityReserved,
      effectiveLowStockThreshold: level.lowStockThreshold !== null ? level.lowStockThreshold : level.productVariant.defaultLowStockThreshold
    };
  }

  async getMovements(tenantId: string, storeId: string, warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    return this.prisma.stockMovement.findMany({
      where: { tenantId, warehouseId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getMovementById(tenantId: string, storeId: string, warehouseId: string, movementId: string) {
    const movement = await this.prisma.stockMovement.findFirst({
      where: { id: movementId, tenantId, warehouseId },
    });

    if (!movement) throw new NotFoundException('Movement not found');
    
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: movement.warehouseId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Movement not found');

    return movement;
  }

  async findByBarcode(tenantId: string, storeId: string, barcode: string) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        tenantId,
        barcode,
        product: { storeId },
      },
      include: {
        product: {
          select: { id: true, name: true, slug: true, visibility: true },
        },
        inventoryLevels: {
          select: {
            warehouseId: true,
            quantityOnHand: true,
            quantityReserved: true,
            lowStockThreshold: true,
            warehouse: { select: { name: true } }
          }
        },
      },
    });

    if (!variant) {
      throw new NotFoundException('Barcode not found in this store');
    }

    const inventoryLevels = variant.inventoryLevels.map(lvl => ({
      ...lvl,
      availableQuantity: lvl.quantityOnHand - lvl.quantityReserved,
      effectiveLowStockThreshold: lvl.lowStockThreshold !== null ? lvl.lowStockThreshold : variant.defaultLowStockThreshold
    }));

    return { ...variant, inventoryLevels };
  }

  async receiveStock(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    variantId: string,
    dto: ReceiveInventoryDto,
    membershipId: string,
  ) {
    const result = await this.mutateStock(
      tenantId, storeId, warehouseId, variantId, dto.quantity,
      StockMovementType.RECEIPT, membershipId, dto.reason, dto.referenceType, dto.referenceId
    );
    
    this.eventEmitter.emit('inventory.stock.received', new StockReceivedEvent(
      tenantId, warehouseId, variantId, dto.quantity, result.inventoryLevel.availableQuantity, result.movement.id
    ));
    
    await this.checkLowStock(tenantId, warehouseId, variantId, result.inventoryLevel.availableQuantity);
    return result;
  }

  async adjustStock(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    variantId: string,
    dto: AdjustInventoryDto,
    membershipId: string,
  ) {
    const qty = dto.type === StockMovementType.ADJUSTMENT_IN ? dto.quantity : -dto.quantity;
    const result = await this.mutateStock(
      tenantId, storeId, warehouseId, variantId, qty,
      dto.type, membershipId, dto.reason, dto.referenceType, dto.referenceId
    );
    
    this.eventEmitter.emit('inventory.stock.adjusted', new StockAdjustedEvent(
      tenantId, warehouseId, variantId, dto.type, qty, dto.reason, result.inventoryLevel.availableQuantity, result.movement.id
    ));
    
    await this.checkLowStock(tenantId, warehouseId, variantId, result.inventoryLevel.availableQuantity);
    return result;
  }

  async deductStock(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    variantId: string,
    quantity: number,
    membershipId: string,
    reason?: string,
    referenceType?: string,
    referenceId?: string,
  ) {
    const result = await this.mutateStock(
      tenantId, storeId, warehouseId, variantId, -quantity,
      StockMovementType.FULFILLMENT, membershipId, reason, referenceType, referenceId
    );

    this.eventEmitter.emit('inventory.stock.deducted', new StockDeductedEvent(
      tenantId, warehouseId, variantId, quantity, result.inventoryLevel.availableQuantity, result.movement.id
    ));

    await this.checkLowStock(tenantId, warehouseId, variantId, result.inventoryLevel.availableQuantity);
    return result;
  }

  async reserveStock(
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.reserveStockTx(tx, tenantId, warehouseId, productVariantId, quantity, membershipId);
      return this.getInventoryLevelWithThreshold(tx, tenantId, warehouseId, productVariantId);
    });
    
    this.eventEmitter.emit('inventory.stock.reserved', new StockReservedEvent(
      tenantId, warehouseId, productVariantId, quantity
    ));
    await this.checkLowStock(tenantId, warehouseId, productVariantId, result.availableQuantity);
    return result;
  }

  async releaseReservation(
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.releaseStockTx(tx, tenantId, warehouseId, productVariantId, quantity, membershipId);
      return this.getInventoryLevelWithThreshold(tx, tenantId, warehouseId, productVariantId);
    });

    this.eventEmitter.emit('inventory.stock.released', new StockReleasedEvent(
      tenantId, warehouseId, productVariantId, quantity
    ));
    return result;
  }
  
  async returnStock(
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.returnStockTx(tx, tenantId, warehouseId, productVariantId, quantity, membershipId);
      return this.getInventoryLevelWithThreshold(tx, tenantId, warehouseId, productVariantId);
    });
    this.eventEmitter.emit('inventory.stock.returned', new StockReturnedEvent(
      tenantId, warehouseId, productVariantId, quantity
    ));
    return result;
  }

  private async getInventoryLevelWithThreshold(tx: any, tenantId: string, warehouseId: string, productVariantId: string) {
    const level = await tx.inventoryLevel.findUnique({
      where: { warehouseId_productVariantId: { warehouseId, productVariantId } },
      include: { productVariant: { select: { defaultLowStockThreshold: true } } }
    });
    if (!level) throw new NotFoundException('Inventory level not found');
    return {
      ...level,
      availableQuantity: level.quantityOnHand - level.quantityReserved,
      effectiveLowStockThreshold: level.lowStockThreshold !== null ? level.lowStockThreshold : level.productVariant.defaultLowStockThreshold
    };
  }

  private async checkLowStock(tenantId: string, warehouseId: string, productVariantId: string, availableQuantity: number) {
    const level = await this.prisma.inventoryLevel.findUnique({
      where: { warehouseId_productVariantId: { warehouseId, productVariantId } },
      include: { productVariant: { select: { defaultLowStockThreshold: true } } }
    });
    if (!level) return;

    const threshold = level.lowStockThreshold !== null ? level.lowStockThreshold : level.productVariant.defaultLowStockThreshold;
    if (availableQuantity <= threshold) {
      this.logger.warn(`Low stock detected for variant ${productVariantId} in warehouse ${warehouseId}. Available: ${availableQuantity}, Threshold: ${threshold}`);
      this.eventEmitter.emit('inventory.stock.low', new LowStockDetectedEvent(
        tenantId, warehouseId, productVariantId, availableQuantity, threshold
      ));
    }
  }

  private async mutateStock(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    productVariantId: string,
    quantityChange: number,
    type: StockMovementType,
    membershipId: string,
    reason?: string,
    referenceType?: string,
    referenceId?: string,
  ) {
    if (quantityChange === 0) throw new BadRequestException('Quantity change cannot be zero');

    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const variant = await this.prisma.productVariant.findFirst({
      where: { id: productVariantId, tenantId, product: { storeId } },
    });
    if (!variant) throw new NotFoundException('Product Variant not found or does not belong to this store');

    return this.prisma.$transaction(async (tx) => {
      await (tx as any).$executeRaw`
        INSERT INTO inventory_levels ("id", "quantityOnHand", "quantityReserved", "tenantId", "warehouseId", "productVariantId", "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), 0, 0, ${tenantId}, ${warehouseId}, ${productVariantId}, NOW(), NOW())
        ON CONFLICT ("warehouseId", "productVariantId") DO NOTHING;
      `;

      const lockedRows = await (tx as any).$queryRaw<any[]>`
        SELECT * FROM inventory_levels 
        WHERE "warehouseId" = ${warehouseId} AND "productVariantId" = ${productVariantId}
        FOR UPDATE;
      `;

      if (!lockedRows.length) {
        throw new Error('Failed to lock inventory level');
      }

      const current = lockedRows[0];
      const quantityBefore = current.quantityOnHand;
      const quantityAfter = quantityBefore + quantityChange;
      const reservedBefore = current.quantityReserved;
      const reservedAfter = reservedBefore;

      if (quantityAfter < 0) {
        throw new BadRequestException('Cannot reduce stock below zero');
      }

      if (reservedAfter > quantityAfter) {
         throw new BadRequestException('Cannot reduce stock below reserved quantity');
      }

      await (tx as any).$executeRaw`
        UPDATE inventory_levels 
        SET "quantityOnHand" = ${quantityAfter}, "updatedAt" = NOW()
        WHERE "id" = ${current.id};
      `;

      const movement = await tx.stockMovement.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId,
          type,
          quantity: quantityChange,
          quantityBefore,
          quantityAfter,
          reservedBefore,
          reservedAfter,
          reason,
          referenceType,
          referenceId,
          createdByMembershipId: membershipId,
        }
      });

      const auditAction = type === StockMovementType.RECEIPT ? AuditAction.INVENTORY_RECEIVED : AuditAction.INVENTORY_ADJUSTED;
      await tx.auditLog.create({
        data: {
          action: auditAction,
          entityType: 'InventoryLevel',
          entityId: current.id,
          membershipId,
          tenantId,
          description: `Stock ${type} by ${quantityChange}. Reason: ${reason || 'None'}`,
          oldValues: { quantityOnHand: quantityBefore },
          newValues: { quantityOnHand: quantityAfter },
        }
      });

      return {
        inventoryLevel: {
          id: current.id,
          quantityOnHand: quantityAfter,
          quantityReserved: reservedAfter,
          availableQuantity: quantityAfter - reservedAfter,
          warehouseId,
          productVariantId
        },
        movement,
      };
    });
  }

  async reserveStockTx(
    tx: Record<string, unknown>,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const lockedRows = await (tx as any).$queryRaw<any[]>`
      SELECT * FROM inventory_levels 
      WHERE "warehouseId" = ${warehouseId} AND "productVariantId" = ${productVariantId} AND "tenantId" = ${tenantId}
      FOR UPDATE;
    `;
    if (!lockedRows.length) throw new BadRequestException(`No inventory level found to reserve for variant ${productVariantId}`);
    
    const current = lockedRows[0];
    const newReserved = current.quantityReserved + quantity;
    if (current.quantityOnHand - newReserved < 0) {
      throw new BadRequestException(`Insufficient unreserved stock for variant ${productVariantId}`);
    }

    await (tx as any).$executeRaw`
      UPDATE inventory_levels 
      SET "quantityReserved" = ${newReserved}, "updatedAt" = NOW()
      WHERE "id" = ${current.id};
    `;

    await (tx as any).stockMovement.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId,
          type: StockMovementType.RESERVATION,
          quantity: quantity,
          quantityBefore: current.quantityOnHand,
          quantityAfter: current.quantityOnHand,
          reservedBefore: current.quantityReserved,
          reservedAfter: newReserved,
          createdByMembershipId: membershipId,
        }
    });

    await (tx as any).auditLog.create({
        data: {
          action: AuditAction.UPDATE,
          entityType: 'InventoryLevel',
          entityId: current.id,
          membershipId,
          tenantId,
          description: `Stock movement of type ${StockMovementType.RESERVATION}`,
        }
      });
  }

  async releaseStockTx(
    tx: Record<string, unknown>,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const lockedRows = await (tx as any).$queryRaw<any[]>`
      SELECT * FROM inventory_levels 
      WHERE "warehouseId" = ${warehouseId} AND "productVariantId" = ${productVariantId} AND "tenantId" = ${tenantId}
      FOR UPDATE;
    `;
    if (!lockedRows.length) return;
    
    const current = lockedRows[0];
    const newReserved = Math.max(0, current.quantityReserved - quantity);

    await (tx as any).$executeRaw`
      UPDATE inventory_levels 
      SET "quantityReserved" = ${newReserved}, "updatedAt" = NOW()
      WHERE "id" = ${current.id};
    `;

    await (tx as any).stockMovement.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId,
          type: StockMovementType.RELEASE,
          quantity: quantity,
          quantityBefore: current.quantityOnHand,
          quantityAfter: current.quantityOnHand,
          reservedBefore: current.quantityReserved,
          reservedAfter: newReserved,
          createdByMembershipId: membershipId,
        }
    });

    await (tx as any).auditLog.create({
        data: {
          action: AuditAction.UPDATE,
          entityType: 'InventoryLevel',
          entityId: current.id,
          membershipId,
          tenantId,
          description: `Stock movement of type ${StockMovementType.RELEASE}`,
        }
      });
  }

  async fulfillReservedStockTx(
    tx: unknown,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const lockedRows = await (tx as any).$queryRaw<any[]>`
      SELECT * FROM inventory_levels 
      WHERE "warehouseId" = ${warehouseId} AND "productVariantId" = ${productVariantId} AND "tenantId" = ${tenantId}
      FOR UPDATE;
    `;
    if (!lockedRows.length) throw new BadRequestException(`No inventory level found to fulfill for variant ${productVariantId}`);
    
    const current = lockedRows[0];
    const newReserved = Math.max(0, current.quantityReserved - quantity);
    const newOnHand = Math.max(0, current.quantityOnHand - quantity);

    await (tx as any).$executeRaw`
      UPDATE inventory_levels 
      SET "quantityReserved" = ${newReserved}, "quantityOnHand" = ${newOnHand}, "updatedAt" = NOW()
      WHERE "id" = ${current.id};
    `;

    await (tx as any).stockMovement.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId,
          type: StockMovementType.FULFILLMENT,
          quantity: -quantity,
          quantityBefore: current.quantityOnHand,
          quantityAfter: newOnHand,
          reservedBefore: current.quantityReserved,
          reservedAfter: newReserved,
          createdByMembershipId: membershipId,
        }
    });

    await (tx as any).auditLog.create({
        data: {
          action: AuditAction.UPDATE,
          entityType: 'InventoryLevel',
          entityId: current.id,
          membershipId,
          tenantId,
          description: `Stock movement of type ${StockMovementType.FULFILLMENT}`,
        }
      });
  }

  async returnStockTx(
    tx: unknown,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
    membershipId?: string,
  ) {
    const lockedRows = await (tx as any).$queryRaw<any[]>`
      SELECT * FROM inventory_levels 
      WHERE "warehouseId" = ${warehouseId} AND "productVariantId" = ${productVariantId} AND "tenantId" = ${tenantId}
      FOR UPDATE;
    `;
    if (!lockedRows.length) throw new BadRequestException(`No inventory level found to return for variant ${productVariantId}`);
    
    const current = lockedRows[0];
    const newOnHand = current.quantityOnHand + quantity;

    await (tx as any).$executeRaw`
      UPDATE inventory_levels 
      SET "quantityOnHand" = ${newOnHand}, "updatedAt" = NOW()
      WHERE "id" = ${current.id};
    `;

    await (tx as any).stockMovement.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId,
          type: StockMovementType.RETURN,
          quantity: quantity,
          quantityBefore: current.quantityOnHand,
          quantityAfter: newOnHand,
          reservedBefore: current.quantityReserved,
          reservedAfter: current.quantityReserved,
          createdByMembershipId: membershipId,
        }
    });

    await (tx as any).auditLog.create({
        data: {
          action: AuditAction.UPDATE,
          entityType: 'InventoryLevel',
          entityId: current.id,
          membershipId,
          tenantId,
          description: `Stock movement of type ${StockMovementType.RETURN}`,
        }
      });
  }

  async updateSettings(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    variantId: string,
    dto: UpdateInventorySettingsDto,
  ) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const level = await this.prisma.inventoryLevel.findFirst({
      where: { tenantId, warehouseId, productVariantId: variantId }
    });
    if (!level) throw new NotFoundException('Inventory level not found');

    return this.prisma.inventoryLevel.update({
      where: { id: level.id },
      data: { lowStockThreshold: dto.lowStockThreshold },
      include: { productVariant: { select: { defaultLowStockThreshold: true } } }
    }).then(updated => ({
      ...updated,
      availableQuantity: updated.quantityOnHand - updated.quantityReserved,
      effectiveLowStockThreshold: updated.lowStockThreshold !== null ? updated.lowStockThreshold : updated.productVariant.defaultLowStockThreshold
    }));
  }
}
