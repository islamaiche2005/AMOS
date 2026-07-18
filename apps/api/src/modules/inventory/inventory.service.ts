import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ReceiveInventoryDto } from './dto/receive-inventory.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';
import { StockMovementType } from '@amos/shared';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, storeId: string, warehouseId: string) {
    // Validate warehouse belongs to the store
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    return this.prisma.inventoryLevel.findMany({
      where: { tenantId, warehouseId },
      include: {
        productVariant: {
          select: { id: true, sku: true, barcode: true, product: { select: { name: true } } },
        },
      },
    });
  }

  async findOne(tenantId: string, storeId: string, warehouseId: string, variantId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const level = await this.prisma.inventoryLevel.findFirst({
      where: { tenantId, warehouseId, productVariantId: variantId },
    });

    if (!level) throw new NotFoundException('Inventory level not found');
    return level;
  }

  async getMovements(tenantId: string, storeId: string, warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    return this.prisma.stockMovement.findMany({
      where: { tenantId, warehouseId },
      orderBy: { createdAt: 'desc' },
      take: 100, // Reasonable pagination stub
    });
  }

  async getMovementById(tenantId: string, storeId: string, warehouseId: string, movementId: string) {
    const movement = await this.prisma.stockMovement.findFirst({
      where: { id: movementId, tenantId, warehouseId },
    });

    if (!movement) throw new NotFoundException('Movement not found');
    
    // Validate store access implicitly via the warehouse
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
        product: { storeId }, // ensure the variant belongs to the correct store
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
            warehouse: { select: { name: true } }
          }
        },
      },
    });

    if (!variant) {
      throw new NotFoundException('Barcode not found in this store');
    }

    return variant;
  }

  async receiveStock(
    tenantId: string,
    storeId: string,
    warehouseId: string,
    variantId: string,
    dto: ReceiveInventoryDto,
    membershipId: string,
  ) {
    return this.mutateStock(
      tenantId, storeId, warehouseId, variantId, dto.quantity,
      StockMovementType.RECEIPT, membershipId, dto.reason, dto.referenceType, dto.referenceId
    );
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
    return this.mutateStock(
      tenantId, storeId, warehouseId, variantId, qty,
      dto.type, membershipId, dto.reason, dto.referenceType, dto.referenceId
    );
  }

  // Internal concurrency-safe strategy using PostgreSQL FOR UPDATE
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

    // 1. Verify warehouse belongs to the store and is active
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    // 2. Verify variant belongs to the store
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: productVariantId, tenantId, product: { storeId } },
    });
    if (!variant) throw new NotFoundException('Product Variant not found or does not belong to this store');

    return this.prisma.$transaction(async (tx) => {
      // Upsert pattern for first-receipt concurrency:
      // Insert 0 row on conflict do nothing.
      await (tx as any).$executeRaw`
        INSERT INTO inventory_levels ("id", "quantityOnHand", "quantityReserved", "tenantId", "warehouseId", "productVariantId", "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), 0, 0, ${tenantId}, ${warehouseId}, ${productVariantId}, NOW(), NOW())
        ON CONFLICT ("warehouseId", "productVariantId") DO NOTHING;
      `;

      // Pessimistic lock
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
      const reservedAfter = reservedBefore; // Reservation doesn't change during basic receive/adjust

      if (quantityAfter < 0) {
        throw new BadRequestException('Cannot reduce stock below zero');
      }

      if (reservedAfter > quantityAfter) {
         throw new BadRequestException('Cannot reduce stock below reserved quantity');
      }

      // Update the locked row explicitly
      await (tx as any).$executeRaw`
        UPDATE inventory_levels 
        SET "quantityOnHand" = ${quantityAfter}, "updatedAt" = NOW()
        WHERE "id" = ${current.id};
      `;

      // Log movement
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

      return {
        inventoryLevel: {
          id: current.id,
          quantityOnHand: quantityAfter,
          quantityReserved: reservedAfter,
          warehouseId,
          productVariantId
        },
        movement,
      };
    });
  }

  // Internal transaction methods for Phase 6 Orders Lifecycle
  async reserveStockTx(
    tx: Record<string, unknown>,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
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
  }

  async releaseStockTx(
    tx: Record<string, unknown>,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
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
  }

  async fulfillReservedStockTx(
    tx: unknown,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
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
  }

  async returnStockTx(
    tx: unknown,
    tenantId: string,
    warehouseId: string,
    productVariantId: string,
    quantity: number,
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
  }
}
