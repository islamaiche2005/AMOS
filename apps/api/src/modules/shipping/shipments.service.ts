import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ShippingManager } from './shipping.manager';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FulfillmentStatus, Prisma, ShipmentSource, ShipmentStatus } from '@prisma/client';
import { OperationalStateTransitionsService } from '../operational-states/operational-state-transitions.service';
import { ShipmentOperationsQueryDto } from './dto/shipment-operations.dto';

@Injectable()
export class ShipmentsService {
  private readonly logger = new Logger(ShipmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly manager: ShippingManager,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
    private readonly transitions: OperationalStateTransitionsService,
  ) {}

  private canonicalProviderStatus(rawStatus: string, current: ShipmentStatus): ShipmentStatus {
    const normalized = rawStatus.trim().toUpperCase().replace(/[\s-]+/g, '_');
    const aliases: Record<string, ShipmentStatus> = {
      READY_FOR_PICKUP: ShipmentStatus.WAITING_PICKUP,
      SHIPPED: ShipmentStatus.IN_TRANSIT,
      FAILED_DELIVERY: ShipmentStatus.DELIVERY_FAILED,
      CANCELED: ShipmentStatus.CANCELLED,
    };
    const candidate = aliases[normalized] ?? normalized;
    return Object.values(ShipmentStatus).includes(candidate as ShipmentStatus)
      ? candidate as ShipmentStatus
      : current;
  }

  private emitShipmentEvent(
    status: ShipmentStatus,
    shipment: { id: string; tenantId: string; orderId: string },
  ) {
    if (status === ShipmentStatus.DELIVERED) {
      this.eventEmitter.emit('shipment.delivered', { shipmentId: shipment.id, tenantId: shipment.tenantId, orderId: shipment.orderId });
    } else if (status === ShipmentStatus.RETURNED) {
      this.eventEmitter.emit('shipment.returned', { shipmentId: shipment.id, tenantId: shipment.tenantId, orderId: shipment.orderId });
    } else if (status === ShipmentStatus.CANCELLED) {
      this.eventEmitter.emit('shipment.cancelled', { shipmentId: shipment.id, tenantId: shipment.tenantId, orderId: shipment.orderId });
    } else if (status === ShipmentStatus.DELIVERY_FAILED) {
      this.eventEmitter.emit('shipment.failed', { shipmentId: shipment.id, tenantId: shipment.tenantId, orderId: shipment.orderId });
    }
  }

  async listForStore(
    tenantId: string,
    storeId: string,
    query: ShipmentOperationsQueryDto,
  ) {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 20, 100);
    const orderScope: Prisma.OrderWhereInput = {
      tenantId,
      storeId,
      deletedAt: null,
      ...(query.orderReference?.trim()
        ? {
            orderNumber: {
              contains: query.orderReference.trim(),
              mode: Prisma.QueryMode.insensitive,
            },
          }
        : {}),
    };
    const where: Prisma.ShipmentWhereInput = {
      tenantId,
      order: orderScope,
      ...(query.status ? { canonicalStatus: query.status } : {}),
      ...(query.provider?.trim()
        ? {
            provider: {
              is: {
                code: {
                  equals: query.provider.trim(),
                  mode: Prisma.QueryMode.insensitive,
                },
              },
            },
          }
        : {}),
      ...(query.tracking?.trim()
        ? {
            packages: {
              some: {
                trackingNumber: {
                  contains: query.tracking.trim(),
                  mode: Prisma.QueryMode.insensitive,
                },
              },
            },
          }
        : {}),
      ...(query.createdFrom || query.createdTo
        ? {
            createdAt: {
              ...(query.createdFrom ? { gte: new Date(query.createdFrom) } : {}),
              ...(query.createdTo ? { lte: new Date(query.createdTo) } : {}),
            },
          }
        : {}),
    };

    const [shipments, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          providerShipmentId: true,
          canonicalStatus: true,
          createdAt: true,
          updatedAt: true,
          provider: { select: { id: true, code: true, name: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          packages: {
            orderBy: { packageNumber: 'asc' },
            take: 1,
            select: { trackingNumber: true },
          },
          order: {
            select: {
              id: true,
              orderNumber: true,
              fulfillment: { select: { status: true } },
            },
          },
        },
      }),
      this.prisma.shipment.count({ where }),
    ]);

    return {
      items: shipments.map((shipment) => ({
        id: shipment.id,
        reference: shipment.id,
        state: shipment.canonicalStatus,
        provider: shipment.provider,
        providerShipmentId: shipment.providerShipmentId,
        trackingNumber: shipment.packages[0]?.trackingNumber ?? null,
        order: {
          id: shipment.order.id,
          reference: shipment.order.orderNumber,
        },
        fulfillment: {
          state: shipment.order.fulfillment?.status ?? null,
          readyForShipment: shipment.order.fulfillment?.status === FulfillmentStatus.READY,
        },
        warehouse: shipment.warehouse,
        createdAt: shipment.createdAt,
        updatedAt: shipment.updatedAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createShipmentForOrder() {
    throw new BadRequestException(
      'Use the explicit store-scoped shipment handoff endpoint with a courier account',
    );
  }

  async syncShipmentStatus(tenantId: string, userId: string, shipmentId: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId, tenantId },
      include: {
        provider: true,
        packages: true,
        order: { select: { storeId: true } },
      }
    });

    if (!shipment) throw new NotFoundException('Shipment not found');
    if (!shipment.provider) throw new BadRequestException('Shipment has no provider linked');

    const mainPackage = shipment.packages[0];
    if (!mainPackage?.trackingNumber) throw new BadRequestException('No tracking number found');

    const latestStatus = await this.manager.syncShipment(tenantId, shipment.provider.code, mainPackage.trackingNumber);

    const internalStatus = this.canonicalProviderStatus(latestStatus, shipment.canonicalStatus);
    const changed = internalStatus !== shipment.canonicalStatus;
    await this.transitions.transitionShipment({
      tenantId,
      storeId: shipment.order.storeId,
      actorId: userId,
      shipmentId: shipment.id,
      to: internalStatus,
      source: ShipmentSource.WEBHOOK,
      providerRawStatus: latestStatus,
      reason: `Status synced from ${shipment.provider.code}`,
    });

    if (changed) {

      this.auditService.logAction({
        tenantId,
        userId,
        module: 'Shipping',
        action: 'shipping.sync',
        entityType: 'Shipment',
        entityId: shipment.id,
        metadata: { fromStatus: shipment.canonicalStatus, toStatus: internalStatus },
      });
      this.emitShipmentEvent(internalStatus, shipment);
    }

    return { status: internalStatus };
  }

  async getShipmentForOrder(tenantId: string, orderId: string) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { orderId, tenantId },
      include: {
        provider: true,
        packages: true
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!shipment) return null;

    // Fetch cost from Order (shipping cost is typically on the order, but we can return 0 if missing)
    const order = await this.prisma.order.findUnique({ where: { id: orderId, tenantId }});

    return {
      id: shipment.id,
      company: shipment.provider?.name || 'Unknown',
      trackingNumber: shipment.packages?.[0]?.trackingNumber || 'N/A',
      status: shipment.status,
      cost: Number(order?.shippingCost) || 0,
      createdAt: shipment.createdAt,
      updatedAt: shipment.updatedAt
    };
  }

  async updateShipmentStatusManually(tenantId: string, userId: string, shipmentId: string, status: ShipmentStatus) {
    if (!Object.values(ShipmentStatus).includes(status)) {
      throw new BadRequestException('Unsupported canonical shipment status');
    }
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId, tenantId },
      include: { order: { select: { storeId: true } } },
    });
    if (!shipment) throw new NotFoundException('Shipment not found');

    const changed = shipment.canonicalStatus !== status;
    const updated = await this.transitions.transitionShipment({
      tenantId,
      storeId: shipment.order.storeId,
      actorId: userId,
      shipmentId,
      to: status,
      source: ShipmentSource.MANUAL,
      reason: 'Manual status update from Dashboard',
    });

    if (changed) {
      this.auditService.logAction({
        tenantId,
        userId,
        module: 'Shipping',
        action: 'shipping.update_status',
        entityType: 'Shipment',
        entityId: shipmentId,
        metadata: { fromStatus: shipment.canonicalStatus, toStatus: status },
      });
      this.emitShipmentEvent(status, shipment);
    }

    return updated;
  }
}

