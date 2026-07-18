import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { OrderConfirmedEvent, OrderCancelledEvent, OrderShippedEvent } from '../orders/events/order.events';
import { Prisma, MovementType, ReservationAction, Inventory } from '@prisma/client';
import { randomUUID } from 'crypto';
import { InventoryReservedEvent, InventoryReleasedEvent, InventoryConsumedEvent } from './events/inventory.events';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  // Used to prevent negative stock safely via DB increment logic
  private async mutateInventory(
    tx: Prisma.TransactionClient,
    tenantId: string,
    inventoryId: string,
    updates: { available?: number, reserved?: number, onHand?: number }
  ): Promise<Inventory> {
    const data: any = {};
    if (updates.available !== undefined) data.availableQuantity = { increment: updates.available };
    if (updates.reserved !== undefined) data.reservedQuantity = { increment: updates.reserved };
    if (updates.onHand !== undefined) data.onHandQuantity = { increment: updates.onHand };

    const inv = await tx.inventory.update({
      where: { id: inventoryId, tenantId },
      data
    });

    if (inv.availableQuantity < 0) {
      throw new ConflictException('Insufficient available inventory');
    }
    if (inv.onHandQuantity < 0) {
      throw new ConflictException('Insufficient physical on-hand inventory');
    }

    return inv;
  }

  async isInventoryEnabled(tenantId: string): Promise<boolean> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { inventoryEnabled: true }
    });
    return tenant?.inventoryEnabled ?? true;
  }

  @OnEvent('order.confirmed')
  async handleOrderConfirmed(event: OrderConfirmedEvent) {
    if (!(await this.isInventoryEnabled(event.tenantId))) return;

    const order = await this.prisma.order.findUnique({
      where: { id: event.orderId, tenantId: event.tenantId },
      include: { items: true }
    });
    if (!order || !order.warehouseId) return;

    const correlationId = randomUUID();
    const reservationIds: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        if (!item.productVariantId) continue;
        const inv = await tx.inventory.findUnique({
          where: { warehouseId_productVariantId: { warehouseId: order.warehouseId!, productVariantId: item.productVariantId } }
        });
        if (!inv) throw new NotFoundException('Inventory record not found for variant');

        // 1. Mutate
        const updated = await this.mutateInventory(tx, event.tenantId, inv.id, {
          available: -item.quantity,
          reserved: item.quantity
        });

        // 2. Append Reservation
        const res = await tx.reservation.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            action: ReservationAction.CREATE,
            quantity: item.quantity,
            referenceType: 'ORDER',
            referenceId: order.id,
            correlationId
          }
        });
        reservationIds.push(res.id);

        // 3. Append Ledger Movement
        await tx.inventoryMovement.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            type: MovementType.RESERVE,
            quantity: item.quantity,
            onHandBefore: inv.onHandQuantity,
            onHandAfter: inv.onHandQuantity,
            reservedBefore: inv.reservedQuantity,
            reservedAfter: updated.reservedQuantity,
            referenceType: 'ORDER',
            referenceId: order.id,
            correlationId,
            idempotencyKey: randomUUID()
          }
        });
      }
    });

    this.eventEmitter.emit('inventory.reserved', new InventoryReservedEvent(event.tenantId, event.orderId, reservationIds));
  }

  @OnEvent('order.cancelled')
  async handleOrderCancelled(event: OrderCancelledEvent) {
    if (!(await this.isInventoryEnabled(event.tenantId))) return;

    // Release reservations if any exist for this order
    const reservations = await this.prisma.reservation.findMany({
      where: { tenantId: event.tenantId, referenceId: event.orderId, action: ReservationAction.CREATE }
    });
    if (!reservations.length) return;

    const correlationId = randomUUID();
    const releasedIds: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      // Group by inventory just in case
      for (const res of reservations) {
        const inv = await tx.inventory.findUnique({ where: { id: res.inventoryId } });
        if (!inv) continue;

        const updated = await this.mutateInventory(tx, event.tenantId, inv.id, {
          available: res.quantity,
          reserved: -res.quantity
        });

        const newRes = await tx.reservation.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            action: ReservationAction.RELEASE,
            quantity: res.quantity,
            referenceType: 'ORDER',
            referenceId: event.orderId,
            correlationId
          }
        });
        releasedIds.push(newRes.id);

        await tx.inventoryMovement.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            type: MovementType.RELEASE,
            quantity: res.quantity,
            onHandBefore: inv.onHandQuantity,
            onHandAfter: inv.onHandQuantity,
            reservedBefore: inv.reservedQuantity,
            reservedAfter: updated.reservedQuantity,
            referenceType: 'ORDER',
            referenceId: event.orderId,
            correlationId,
            idempotencyKey: randomUUID()
          }
        });
      }
    });

    this.eventEmitter.emit('inventory.released', new InventoryReleasedEvent(event.tenantId, event.orderId, releasedIds));
  }

  @OnEvent('order.shipped')
  async handleOrderShipped(event: OrderShippedEvent) {
    if (!(await this.isInventoryEnabled(event.tenantId))) return;

    const reservations = await this.prisma.reservation.findMany({
      where: { tenantId: event.tenantId, referenceId: event.orderId, action: ReservationAction.CREATE }
    });
    if (!reservations.length) return;

    const correlationId = randomUUID();
    const movements: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      for (const res of reservations) {
        const inv = await tx.inventory.findUnique({ where: { id: res.inventoryId } });
        if (!inv) continue;

        const updated = await this.mutateInventory(tx, event.tenantId, inv.id, {
          onHand: -res.quantity,
          reserved: -res.quantity
        });

        await tx.reservation.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            action: ReservationAction.CONSUME,
            quantity: res.quantity,
            referenceType: 'ORDER',
            referenceId: event.orderId,
            correlationId
          }
        });

        const mov = await tx.inventoryMovement.create({
          data: {
            tenantId: event.tenantId,
            inventoryId: inv.id,
            type: MovementType.CONSUME,
            quantity: res.quantity,
            onHandBefore: inv.onHandQuantity,
            onHandAfter: updated.onHandQuantity,
            reservedBefore: inv.reservedQuantity,
            reservedAfter: updated.reservedQuantity,
            referenceType: 'ORDER',
            referenceId: event.orderId,
            correlationId,
            idempotencyKey: randomUUID()
          }
        });
        movements.push(mov.id);
      }
    });

    this.eventEmitter.emit('inventory.consumed', new InventoryConsumedEvent(event.tenantId, event.orderId, movements));
  }
}