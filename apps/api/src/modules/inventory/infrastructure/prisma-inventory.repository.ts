import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/interfaces/inventory.repository.interface';
import { Inventory } from '../domain/inventory.aggregate';
import { PrismaService } from '../../../prisma/prisma.service';
import { InventoryPrismaMapper } from './mappers/inventory.prisma-mapper';
import { Prisma } from '@prisma/client';
import { InventoryReservation } from '../domain/entities/inventory-reservation.entity';

@Injectable()
export class PrismaInventoryRepository implements InventoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Inventory | null> {
    const raw = await this.prisma.inventory.findUnique({
      where: { id },
      include: {
        reservations: true,
        adjustments: true,
        stockMovements: true,
      },
    });

    if (!raw) return null;
    return InventoryPrismaMapper.toDomain(raw);
  }

  async findByVariantId(variantId: string): Promise<Inventory[]> {
    const raws = await this.prisma.inventory.findMany({
      where: { productVariantId: variantId },
      include: {
        reservations: true,
        adjustments: true,
        stockMovements: true,
      },
    });

    return raws.map((raw: any) => InventoryPrismaMapper.toDomain(raw));
  }

  async findByVariantAndWarehouse(variantId: string, warehouseId: string): Promise<Inventory | null> {
    const raw = await this.prisma.inventory.findUnique({
      where: {
        warehouseId_productVariantId: {
          warehouseId,
          productVariantId: variantId,
        },
      },
      include: {
        reservations: true,
        adjustments: true,
        stockMovements: true,
      },
    });

    if (!raw) return null;
    return InventoryPrismaMapper.toDomain(raw);
  }

  async save(inventory: Inventory): Promise<void> {
    // Fetch tenantId from the Warehouse as a reliable source of truth
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: inventory.getWarehouseId().getValue() },
      select: { tenantId: true }
    });
    
    if (!warehouse) {
      throw new Error(`Warehouse ${inventory.getWarehouseId().getValue()} not found when saving inventory.`);
    }
    const tenantId = warehouse.tenantId;

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Upsert the Inventory Root
      await tx.inventory.upsert({
        where: { id: inventory.getId().getValue() },
        update: {
          physicalStock: inventory.getPhysicalStock().getValue(),
          reservedStock: inventory.getReservations().reduce((sum: number, r: InventoryReservation) => sum + r.getQuantity().getValue(), 0),
          availableStock: inventory.getAvailableStock().getValue(),
          status: inventory.getStatus(),
          updatedAt: inventory.getUpdatedAt(),
        },
        create: {
          id: inventory.getId().getValue(),
          tenantId,
          productVariantId: inventory.getVariantId(),
          warehouseId: inventory.getWarehouseId().getValue(),
          physicalStock: inventory.getPhysicalStock().getValue(),
          reservedStock: inventory.getReservations().reduce((sum: number, r: InventoryReservation) => sum + r.getQuantity().getValue(), 0),
          availableStock: inventory.getAvailableStock().getValue(),
          status: inventory.getStatus(),
          createdAt: inventory.getCreatedAt(),
          updatedAt: inventory.getUpdatedAt(),
        },
      });

      // 2. Synchronize Reservations
      const reservations = inventory.getReservations();
      for (const res of reservations) {
        await tx.inventoryReservation.upsert({
          where: { id: res.getId().getValue() },
          update: {
            quantity: res.getQuantity().getValue(),
            isCommitted: res.getIsCommitted(),
            expiresAt: res.getExpiresAt(),
            updatedAt: res.getUpdatedAt(),
          },
          create: {
            id: res.getId().getValue(),
            tenantId,
            inventoryId: inventory.getId().getValue(),
            quantity: res.getQuantity().getValue(),
            referenceId: res.getReferenceId(),
            isCommitted: res.getIsCommitted(),
            expiresAt: res.getExpiresAt(),
            createdAt: res.getCreatedAt(),
            updatedAt: res.getUpdatedAt(),
          },
        });
      }

      // 3. Synchronize Adjustments
      const adjustments = inventory.getAdjustments();
      for (const adj of adjustments) {
        await tx.inventoryAdjustment.upsert({
          where: { id: adj.getId() },
          update: {
            reason: adj.getReason() as any,
            quantityChange: adj.getQuantityChange(),
            note: adj.getNote(),
            updatedAt: adj.getUpdatedAt(),
          },
          create: {
            id: adj.getId(),
            tenantId,
            inventoryId: inventory.getId().getValue(),
            reason: adj.getReason() as any,
            quantityChange: adj.getQuantityChange(),
            note: adj.getNote(),
            createdAt: adj.getCreatedAt(),
            updatedAt: adj.getUpdatedAt(),
          },
        });
      }

      // 4. Append Stock Movements
      // In a high-throughput system, we only insert new movements rather than syncing the whole ledger.
      // But for simplicity of aggregate pattern, we upsert based on ID.
      const movements = inventory.getMovements();
      for (const mov of movements) {
        await tx.stockMovement.upsert({
          where: { id: mov.getId() },
          update: {}, // Movements are immutable
          create: {
            id: mov.getId(),
            tenantId,
            inventoryId: inventory.getId().getValue(),
            type: mov.getType() as any,
            quantity: mov.getQuantity().getValue(),
            referenceId: mov.getReferenceId(),
            createdAt: mov.getCreatedAt(),
          },
        });
      }
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.inventory.delete({ where: { id } });
  }
}
