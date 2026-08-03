import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/interfaces/inventory.repository.interface';
import { Inventory } from '../domain/inventory.aggregate';
import { PrismaService } from '../../../prisma/prisma.service';
import { InventoryPrismaMapper } from './mappers/inventory.prisma-mapper';
import { Prisma } from '@prisma/client';
import { InventoryReservation } from '../domain/entities/inventory-reservation.entity';
import { InventoryMovement } from '../domain/entities/inventory-movement.entity';

@Injectable()
export class PrismaInventoryRepository implements InventoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Inventory | null> {
    const raw = await this.prisma.inventory.findUnique({
      where: { id },
      include: {
        reservations: true,
        movements: true,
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
        movements: true,
      },
    });

    return raws.map((raw: any) => InventoryPrismaMapper.toDomain(raw));
  }

  async findByWarehouseAndVariant(tenantId: string, warehouseId: string, variantId: string): Promise<Inventory | null> {
    const raw = await this.prisma.inventory.findFirst({
      where: {
        tenantId,
        warehouseId,
        productVariantId: variantId,
      },
      include: {
        reservations: true,
        movements: true,
      },
    });

    if (!raw) return null;
    return InventoryPrismaMapper.toDomain(raw);
  }

  async save(inventory: Inventory): Promise<void> {
    const tenantId = inventory.getTenantId();
    
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Optimistic Locking on the Inventory Root
      // If the inventory exists, check the version.
      const existing = await tx.inventory.findUnique({
        where: { id: inventory.getId().getValue() },
        select: { version: true }
      });

      if (existing) {
        if (existing.version >= inventory.getVersion() && existing.version > 1) {
          throw new Error('Optimistic locking failure: inventory version mismatch.');
        }

        await tx.inventory.update({
          where: { id: inventory.getId().getValue() },
          data: {
            onHand: inventory.getOnHand(),
            reserved: inventory.getReserved(),
            available: inventory.getAvailable(),
            status: inventory.getStatus(),
            version: inventory.getVersion(),
            lastMovementAt: inventory.getMovements().length > 0 ? inventory.getMovements()[inventory.getMovements().length - 1].getTimestamp() : null,
            updatedAt: new Date(),
          }
        });
      } else {
        await tx.inventory.create({
          data: {
            id: inventory.getId().getValue(),
            tenantId,
            productVariantId: inventory.getVariantId(),
            warehouseId: inventory.getWarehouseId().getValue(),
            onHand: inventory.getOnHand(),
            reserved: inventory.getReserved(),
            available: inventory.getAvailable(),
            status: inventory.getStatus(),
            version: inventory.getVersion(),
            createdAt: new Date(),
            updatedAt: new Date(),
          }
        });
      }

      // 2. Synchronize Reservations
      const reservations = inventory.getReservations();
      for (const res of reservations) {
        await tx.inventoryReservation.upsert({
          where: { id: res.getId().getValue() },
          update: {
            status: res.getStatus() as any,
            quantity: res.getQuantity().getValue(),
            updatedAt: new Date(),
          },
          create: {
            id: res.getId().getValue(),
            tenantId,
            inventoryId: inventory.getId().getValue(),
            quantity: res.getQuantity().getValue(),
            status: res.getStatus() as any,
            referenceType: res.getReferenceType() as any,
            referenceId: res.getReferenceId(),
            expiresAt: res.getExpiresAt(),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }

      // 3. Append Stock Movements
      // Only insert new movements
      const movements = inventory.getMovements();
      for (const mov of movements) {
        // Upsert to handle replays gracefully
        await tx.inventoryMovement.upsert({
          where: { id: mov.getId().getValue() },
          update: {}, // Immutable
          create: {
            id: mov.getId().getValue(),
            tenantId,
            sequenceNumber: mov.getSequenceNumber(),
            warehouseId: mov.getWarehouseId().getValue(),
            inventoryId: inventory.getId().getValue(),
            variantId: mov.getVariantId(),
            type: mov.getType() as any,
            quantity: mov.getQuantity().getValue(),
            quantityBefore: mov.getQuantityBefore().getValue(),
            quantityAfter: mov.getQuantityAfter().getValue(),
            referenceType: mov.getReferenceType() as any,
            referenceId: mov.getReferenceId(),
            reason: mov.getReason(),
            actorId: mov.getActorId(),
            timestamp: mov.getTimestamp(),
          },
        });
      }
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.inventory.delete({ where: { id } });
  }
}
