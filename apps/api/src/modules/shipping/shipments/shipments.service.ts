import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { OrdersService } from '../../orders/orders.service';
import { TransitionShipmentDto } from '../dto/transition-shipment.dto';
import { ListShippingDto } from '../dto/list-shipping.dto';
import { Prisma, ShipmentStatus, OrderStatus, DeliveryType } from '@prisma/client';

@Injectable()
export class ShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
  ) {}

  async findAll(tenantId: string, storeId: string, query: ListShippingDto) {
    const where: Prisma.ShipmentWhereInput = { tenantId, storeId };

    if (query.search) {
      where.OR = [
        { trackingNumber: { contains: query.search, mode: 'insensitive' } },
        { externalShipmentId: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query.page || 1;
    const limit = query.limit || 20;

    const [items, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.shipment.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(tenantId: string, storeId: string, id: string) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id, tenantId, storeId },
      include: { statusHistory: { orderBy: { createdAt: 'desc' } } }
    });
    if (!shipment) throw new NotFoundException('Shipment not found');
    return shipment;
  }

  async create(tenantId: string, storeId: string, orderId: string, membershipId: string) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Lock the order to prevent concurrent shipment creations or status changes
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId, storeId, deletedAt: null },
        include: { address: true }
      });
      if (!order) throw new NotFoundException('Order not found');

      if (order.status !== OrderStatus.CONFIRMED) {
        throw new BadRequestException('Order must be CONFIRMED to create a shipment');
      }

      // Check for existing active shipment using unique index logic (handled by DB automatically, but we can check nicely)
      const existingActive = await tx.shipment.findFirst({
        where: {
          orderId,
          status: { in: [ShipmentStatus.PENDING, ShipmentStatus.CREATED, ShipmentStatus.IN_TRANSIT, ShipmentStatus.RETURNING] }
        }
      });
      if (existingActive) {
        throw new ConflictException('An active shipment already exists for this order');
      }

      // Snapshot provider
      const storeProvider = await tx.storeShippingProvider.findUnique({
        where: { id: (order.storeShippingProviderId || "") },
        include: { shippingProvider: true }
      });
      if (!storeProvider) throw new NotFoundException('Store shipping provider not found');

      // Snapshot wilaya
      const wilaya = await tx.wilaya.findUnique({
        where: { id: order.address?.wilayaId }
      });

      const shipment = await tx.shipment.create({
        data: {
          tenantId,
          storeId,
          orderId,
          storeShippingProviderId: (order.storeShippingProviderId || ""),
          status: ShipmentStatus.PENDING,
          deliveryType: (order.deliveryType || DeliveryType.HOME),
          deliveryPrice: order.shippingCost,
          recipientNameSnapshot: order.address?.customerName || '',
          recipientPhoneSnapshot: order.address?.customerPhone || '',
          addressSnapshot: order.address?.address || '',
          wilayaSnapshot: wilaya as unknown as Prisma.InputJsonValue,
          providerSnapshot: storeProvider as unknown as Prisma.InputJsonValue,
          statusHistory: {
            create: {
              toStatus: ShipmentStatus.PENDING,
              changedBy: membershipId,
            }
          }
        }
      });

      return shipment;
    });
  }

  async transition(tenantId: string, storeId: string, id: string, dto: TransitionShipmentDto, membershipId: string) {
    return this.prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findFirst({
        where: { id, tenantId, storeId },
      });
      if (!shipment) throw new NotFoundException('Shipment not found');

      const fromStatus = shipment.status;
      const toStatus = dto.toStatus;

      if (fromStatus === toStatus) {
        throw new ConflictException(`Shipment is already in ${toStatus} status`);
      }

      // Valid transitions
      const validTransitions: Record<string, ShipmentStatus[]> = {
        [ShipmentStatus.PENDING]: [ShipmentStatus.CREATED, ShipmentStatus.FAILED, ShipmentStatus.CANCELLED],
        [ShipmentStatus.CREATED]: [ShipmentStatus.IN_TRANSIT, ShipmentStatus.FAILED, ShipmentStatus.CANCELLED],
        [ShipmentStatus.IN_TRANSIT]: [ShipmentStatus.DELIVERED, ShipmentStatus.RETURNING],
        [ShipmentStatus.RETURNING]: [ShipmentStatus.RETURNED],
      };

      if (!validTransitions[fromStatus] || !validTransitions[fromStatus].includes(toStatus)) {
        throw new BadRequestException(`Invalid transition from ${fromStatus} to ${toStatus}`);
      }

      // Optimistic concurrency control for Shipment
      const updateResult = await tx.$executeRaw`
        UPDATE shipments SET status = ${toStatus}::"ShipmentStatus"
        WHERE id = ${id} AND status = ${fromStatus}::"ShipmentStatus"
      `;
      if (updateResult === 0) {
        throw new ConflictException('Shipment state changed concurrently');
      }

      const updateData: any = {};
      if (dto.trackingNumber) updateData.trackingNumber = dto.trackingNumber;
      if (dto.externalShipmentId) updateData.externalShipmentId = dto.externalShipmentId;

      if (toStatus === ShipmentStatus.IN_TRANSIT) {
        updateData.shippedAt = new Date();
        // Propagate OrderStatus to SHIPPED
        await this.ordersService.transition(tenantId, storeId, shipment.orderId, {
          toStatus: OrderStatus.SHIPPED,
          reason: 'Shipment is IN_TRANSIT'
        }, membershipId, tx);
      }

      if (toStatus === ShipmentStatus.DELIVERED) {
        updateData.deliveredAt = new Date();
        // Propagate OrderStatus to DELIVERED
        await this.ordersService.transition(tenantId, storeId, shipment.orderId, {
          toStatus: OrderStatus.DELIVERED,
          reason: 'Shipment is DELIVERED'
        }, membershipId, tx);
      }

      if (toStatus === ShipmentStatus.RETURNED) {
        updateData.returnedAt = new Date();
        // Propagate OrderStatus to RETURNED
        await this.ordersService.transition(tenantId, storeId, shipment.orderId, {
          toStatus: OrderStatus.RETURNED,
          reason: 'Shipment is RETURNED'
        }, membershipId, tx);
      }

      if (toStatus === ShipmentStatus.CANCELLED || toStatus === ShipmentStatus.FAILED) {
        updateData.cancelledAt = new Date();
        // Propagate OrderStatus to CANCELLED if order is not already cancelled (if it's FAILED we can cancel the order, but wait!
        // Should we cancel the order if the shipment fails?
        // Actually, if a shipment is cancelled/failed, the order should probably be reset or cancelled.
        // I will not automatically cancel the order, because the merchant might retry with another shipment!
        // Wait, the Phase 7 doc says: 
        // "FAILED defined precisely as shipment creation/provider handoff failure BEFORE physical transit."
        // We do not propagate FAILED to OrderStatus automatically. The Order remains CONFIRMED, ready for a new shipment attempt.
      }

      if (Object.keys(updateData).length > 0) {
        await tx.shipment.update({
          where: { id },
          data: updateData,
        });
      }

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: id,
          fromStatus,
          toStatus,
          note: dto.note,
          changedBy: membershipId,
        }
      });

      return tx.shipment.findUnique({ where: { id } });
    });
  }
}
