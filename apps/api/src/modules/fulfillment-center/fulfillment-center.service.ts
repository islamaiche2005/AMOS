import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfirmationStatus,
  FulfillmentStatus,
  InventoryReferenceType,
  Prisma,
  ReservationStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OperationalStateTransitionsService } from '../operational-states/operational-state-transitions.service';
import { ShipmentHandoffService } from '../shipping/shipment-handoff.service';
import {
  FulfillmentQueueQueryDto,
  RecordFulfillmentQuantitiesDto,
  ReportFulfillmentShortageDto,
  TransitionFulfillmentDto,
} from './dto/fulfillment-center.dto';
import {
  FulfillmentCenterScope,
  FulfillmentQuantityInput,
} from './fulfillment-center.types';

@Injectable()
export class FulfillmentCenterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transitions: OperationalStateTransitionsService,
    private readonly shipmentHandoff: ShipmentHandoffService,
    private readonly audit: AuditService,
  ) {}

  private safeText(value: string | undefined, maxLength: number): string | undefined {
    if (value === undefined) return undefined;
    const normalized = value.trim();
    if (!normalized) return undefined;
    if (
      normalized.length > maxLength ||
      /[<>\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(normalized)
    ) {
      throw new BadRequestException('Operational text is invalid');
    }
    return normalized;
  }

  private scopedOrderWhere(scope: FulfillmentCenterScope, orderId?: string): any {
    return {
      ...(orderId ? { id: orderId } : {}),
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      deletedAt: null,
    };
  }

  private workItemInclude(): any {
    return {
      confirmation: { select: { status: true } },
      address: { select: { wilayaId: true, communeId: true } },
      warehouse: { select: { id: true, name: true, code: true } },
      items: {
        select: {
          id: true,
          productId: true,
          productVariantId: true,
          productName: true,
          variantName: true,
          sku: true,
          quantity: true,
        },
      },
      fulfillment: {
        include: {
          warehouse: { select: { id: true, name: true, code: true } },
          items: {
            include: {
              inventory: {
                select: {
                  id: true,
                  tenantId: true,
                  warehouseId: true,
                  productVariantId: true,
                  onHand: true,
                  reserved: true,
                  available: true,
                },
              },
              inventoryReservation: {
                select: {
                  id: true,
                  tenantId: true,
                  inventoryId: true,
                  quantity: true,
                  status: true,
                  referenceType: true,
                  referenceId: true,
                  expiresAt: true,
                },
              },
            },
          },
        },
      },
    };
  }

  private mapWorkItem(order: any) {
    const fulfillment = order.fulfillment ?? null;
    const fulfillmentItems = new Map<string, any>(
      (fulfillment?.items ?? []).map((item: any) => [item.orderItemId, item]),
    );
    const items = order.items.map((orderItem: any) => {
      const operational = fulfillmentItems.get(orderItem.id) ?? null;
      const reservation = operational?.inventoryReservation ?? null;
      const inventory = operational?.inventory ?? null;
      return {
        orderItemId: orderItem.id,
        productId: orderItem.productId,
        productVariantId: orderItem.productVariantId,
        productName: orderItem.productName,
        variantName: orderItem.variantName,
        sku: orderItem.sku,
        orderedQuantity: orderItem.quantity,
        reservedQuantity: reservation?.quantity ?? 0,
        pickedQuantity: operational?.pickedQuantity ?? 0,
        packedQuantity: operational?.packedQuantity ?? 0,
        shortageQuantity: operational?.shortageQuantity ?? 0,
        shortageReason: operational?.shortageReason ?? null,
        operationalNote: operational?.operationalNote ?? null,
        inventory: inventory
          ? {
              id: inventory.id,
              warehouseId: inventory.warehouseId,
              onHand: inventory.onHand,
              reserved: inventory.reserved,
              available: inventory.available,
            }
          : null,
        reservation: reservation
          ? {
              id: reservation.id,
              status: reservation.status,
              quantity: reservation.quantity,
              expiresAt: reservation.expiresAt,
            }
          : null,
        timestamps: {
          pickedAt: operational?.pickedAt ?? null,
          packedAt: operational?.packedAt ?? null,
          shortageReportedAt: operational?.shortageReportedAt ?? null,
          updatedAt: operational?.updatedAt ?? null,
        },
      };
    });
    const hasShortage = items.some((item: any) => item.shortageQuantity > 0);
    const orderItemIds = new Set<string>(order.items.map((item: any) => item.id));
    const initializedIds = new Set<string>(
      (fulfillment?.items ?? []).map((item: any) => item.orderItemId),
    );
    const initialized = Boolean(fulfillment) &&
      orderItemIds.size > 0 &&
      orderItemIds.size === initializedIds.size &&
      [...orderItemIds].every((id) => initializedIds.has(id));
    const activityDates = [
      fulfillment?.reservedAt,
      fulfillment?.pickedAt,
      fulfillment?.packedAt,
      fulfillment?.readyAt,
      fulfillment?.releasedAt,
      fulfillment?.updatedAt,
      ...items.flatMap((item: any) => [
        item.timestamps.pickedAt,
        item.timestamps.packedAt,
        item.timestamps.shortageReportedAt,
        item.timestamps.updatedAt,
      ]),
    ].filter((value): value is Date => value instanceof Date);
    const latestActivityAt = activityDates.length
      ? new Date(Math.max(...activityDates.map((value) => value.getTime())))
      : null;

    return {
      order: {
        orderId: order.id,
        reference: order.orderNumber,
        createdAt: order.createdAt,
        confirmationState: order.confirmation?.status ?? null,
        fulfillmentState: fulfillment?.status ?? FulfillmentStatus.UNALLOCATED,
      },
      delivery: {
        mode: order.deliveryType ?? null,
        wilayaId: order.address?.wilayaId ?? null,
        communeId: order.address?.communeId ?? null,
      },
      warehouse: fulfillment?.warehouse ?? order.warehouse ?? null,
      items,
      operational: {
        initialized,
        hasShortage,
        readyForShipment:
          fulfillment?.status === FulfillmentStatus.READY && !hasShortage,
        latestActivityAt,
      },
    };
  }

  async list(scope: FulfillmentCenterScope, query: FulfillmentQueueQueryDto) {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 20, 100);
    const where: any = this.scopedOrderWhere(scope);
    const and: any[] = [
      {
        OR: [
          { fulfillment: { isNot: null } },
          {
            confirmation: {
              is: {
                status: {
                  in: [ConfirmationStatus.CONFIRMED, ConfirmationStatus.NOT_REQUIRED],
                },
              },
            },
          },
        ],
      },
    ];

    if (query.warehouseId) {
      const warehouse = await this.prisma.warehouse.findFirst({
        where: {
          id: query.warehouseId,
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!warehouse) {
        throw new NotFoundException('Warehouse not found in tenant/store scope');
      }
      where.warehouseId = warehouse.id;
    }

    if (query.state === FulfillmentStatus.UNALLOCATED) {
      and.push({
        OR: [
          { fulfillment: { is: null } },
          { fulfillment: { is: { status: FulfillmentStatus.UNALLOCATED } } },
        ],
      });
    } else if (query.state) {
      and.push({ fulfillment: { is: { status: query.state } } });
    }
    if (query.ready === true) {
      and.push({ fulfillment: { is: { status: FulfillmentStatus.READY } } });
    } else if (query.ready === false) {
      and.push({
        OR: [
          { fulfillment: { is: null } },
          { fulfillment: { is: { status: { not: FulfillmentStatus.READY } } } },
        ],
      });
    }
    if (query.shortage === true) {
      and.push({
        fulfillment: {
          is: { items: { some: { shortageQuantity: { gt: 0 } } } },
        },
      });
    } else if (query.shortage === false) {
      and.push({
        OR: [
          { fulfillment: { is: null } },
          {
            fulfillment: {
              is: { items: { none: { shortageQuantity: { gt: 0 } } } },
            },
          },
        ],
      });
    }
    if (query.createdFrom || query.createdTo) {
      where.createdAt = {
        ...(query.createdFrom ? { gte: new Date(query.createdFrom) } : {}),
        ...(query.createdTo ? { lte: new Date(query.createdTo) } : {}),
      };
    }
    if (query.search?.trim()) {
      and.push({
        orderNumber: { contains: query.search.trim(), mode: 'insensitive' },
      });
    }
    where.AND = and;

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: this.workItemInclude(),
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: orders.map((order: any) => this.mapWorkItem(order)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async detail(scope: FulfillmentCenterScope, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: this.scopedOrderWhere(scope, orderId),
      include: this.workItemInclude(),
    });
    if (!order) throw new NotFoundException('Fulfillment work item not found');
    return this.mapWorkItem(order);
  }

  async initialize(scope: FulfillmentCenterScope, orderId: string) {
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          const order = await tx.order.findFirst({
            where: this.scopedOrderWhere(scope, orderId),
            include: {
              confirmation: { select: { status: true } },
              items: true,
              fulfillment: true,
            },
          });
          if (!order) throw new NotFoundException('Fulfillment work item not found');
          if (
            !order.confirmation ||
            !(<ConfirmationStatus[]>[
              ConfirmationStatus.CONFIRMED,
              ConfirmationStatus.NOT_REQUIRED,
            ]).includes(order.confirmation.status)
          ) {
            throw new BadRequestException(
              'Only canonically confirmed or confirmation-exempt orders can enter fulfillment',
            );
          }
          if (!order.warehouseId) {
            throw new BadRequestException('Order does not have an assigned warehouse');
          }
          const warehouse = await tx.warehouse.findFirst({
            where: {
              id: order.warehouseId,
              tenantId: scope.tenantId,
              storeId: scope.storeId,
              isActive: true,
              deletedAt: null,
            },
            select: { id: true },
          });
          if (!warehouse) {
            throw new BadRequestException('Order warehouse is outside tenant/store scope');
          }
          if (order.items.length === 0) {
            throw new BadRequestException('Order has no fulfillment items');
          }

          let fulfillment = order.fulfillment;
          if (!fulfillment) {
            fulfillment = await tx.orderFulfillment.create({
              data: {
                tenantId: scope.tenantId,
                storeId: scope.storeId,
                orderId: order.id,
                warehouseId: warehouse.id,
              },
            });
          } else if (fulfillment.warehouseId === null) {
            fulfillment = await tx.orderFulfillment.update({
              where: { id: fulfillment.id },
              data: { warehouseId: warehouse.id },
            });
          } else if (fulfillment.warehouseId !== warehouse.id) {
            throw new BadRequestException(
              'Fulfillment warehouse does not match the assigned order warehouse',
            );
          }
          if (
            fulfillment.tenantId !== scope.tenantId ||
            fulfillment.storeId !== scope.storeId
          ) {
            throw new BadRequestException('Fulfillment ownership mismatch');
          }

          const existingItems = await tx.fulfillmentItem.findMany({
            where: {
              tenantId: scope.tenantId,
              storeId: scope.storeId,
              fulfillmentId: fulfillment.id,
            },
            include: {
              inventory: true,
              inventoryReservation: true,
              orderItem: true,
            },
          });
          const byOrderItem = new Map(
            existingItems.map((item) => [item.orderItemId, item]),
          );
          for (const existing of existingItems) {
            this.assertEvidence(scope, order, fulfillment, existing);
          }
          let createdCount = 0;

          for (const orderItem of order.items) {
            if (!orderItem.productVariantId) {
              throw new BadRequestException(
                `Order item ${orderItem.id} has no attributable product variant`,
              );
            }
            const existing = byOrderItem.get(orderItem.id);
            if (existing) continue;

            const inventory = await tx.inventory.findFirst({
              where: {
                tenantId: scope.tenantId,
                warehouseId: warehouse.id,
                productVariantId: orderItem.productVariantId,
              },
            });
            if (!inventory) {
              throw new BadRequestException(
                `No scoped inventory evidence for order item ${orderItem.id}`,
              );
            }
            const now = new Date();
            const reservations = await tx.inventoryReservation.findMany({
              where: {
                tenantId: scope.tenantId,
                inventoryId: inventory.id,
                referenceType: InventoryReferenceType.ORDER,
                referenceId: { in: [orderItem.id, order.id] },
                status: ReservationStatus.CREATED,
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                fulfillmentItem: { is: null },
              },
              orderBy: { id: 'asc' },
            });
            const itemReservations = reservations.filter(
              (reservation) => reservation.referenceId === orderItem.id,
            );
            const orderReservations = reservations.filter(
              (reservation) => reservation.referenceId === order.id,
            );
            let reservation: (typeof reservations)[number] | undefined;
            if (itemReservations.length === 1) {
              reservation = itemReservations[0];
            } else if (itemReservations.length > 1) {
              throw new BadRequestException(
                `Ambiguous reservation evidence for order item ${orderItem.id}`,
              );
            } else {
              const matchingVariantLines = order.items.filter(
                (candidate) =>
                  candidate.productVariantId === orderItem.productVariantId,
              );
              if (matchingVariantLines.length === 1 && orderReservations.length === 1) {
                reservation = orderReservations[0];
              } else {
                throw new BadRequestException(
                  `Missing attributable reservation evidence for order item ${orderItem.id}`,
                );
              }
            }
            if (
              reservation.quantity < orderItem.quantity ||
              inventory.reserved < reservation.quantity
            ) {
              throw new BadRequestException(
                `Reservation evidence is insufficient for order item ${orderItem.id}`,
              );
            }

            await tx.fulfillmentItem.create({
              data: {
                tenantId: scope.tenantId,
                storeId: scope.storeId,
                fulfillmentId: fulfillment.id,
                orderItemId: orderItem.id,
                inventoryId: inventory.id,
                inventoryReservationId: reservation.id,
              },
            });
            createdCount += 1;
          }

          return { fulfillmentId: fulfillment.id, createdCount };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      if (result.createdCount > 0) {
        void this.audit.logAction({
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          userId: scope.userId,
          membershipId: scope.membershipId,
          module: 'FulfillmentCenter',
          action: 'fulfillment.initialize',
          entityType: 'OrderFulfillment',
          entityId: result.fulfillmentId,
          metadata: { orderId, initializedItemCount: result.createdCount },
        });
      }
      return this.detail(scope, orderId);
    } catch (error: any) {
      if (error?.code === 'P2034' || error?.code === 'P2002') {
        throw new ConflictException(
          'Fulfillment initialization conflicted with another operation; retry safely',
        );
      }
      throw error;
    }
  }

  async pick(
    scope: FulfillmentCenterScope,
    orderId: string,
    dto: RecordFulfillmentQuantitiesDto,
  ) {
    this.assertUniqueInputs(dto.items);
    const result = await this.serializable(async (tx) => {
      const fulfillment = await this.loadForWrite(tx, scope, orderId);
      if (fulfillment.status !== FulfillmentStatus.PICKING) {
        throw new BadRequestException('Picking is allowed only in PICKING state');
      }
      const changes = [];
      for (const input of dto.items) {
        this.assertQuantity(input.quantity);
        const item = this.itemForInput(fulfillment, input.orderItemId);
        this.assertEvidence(scope, fulfillment.order, fulfillment, item);
        const note = this.safeText(input.operationalNote, 500);
        if (
          input.quantity > item.orderItem.quantity ||
          input.quantity > item.inventoryReservation.quantity
        ) {
          throw new BadRequestException('Picked quantity exceeds ordered or reserved quantity');
        }
        if (input.quantity + item.shortageQuantity > item.orderItem.quantity) {
          throw new BadRequestException('Picked and shortage quantities exceed ordered quantity');
        }
        if (input.quantity < item.packedQuantity) {
          throw new BadRequestException('Picked quantity cannot be below packed quantity');
        }
        const before = item.pickedQuantity;
        const updated = await tx.fulfillmentItem.update({
          where: { id: item.id },
          data: {
            pickedQuantity: input.quantity,
            pickedAt: input.quantity > 0 ? new Date() : null,
            ...(note !== undefined ? { operationalNote: note } : {}),
          },
        });
        changes.push({ orderItemId: item.orderItemId, before, after: updated.pickedQuantity });
      }
      return { fulfillmentId: fulfillment.id, changes };
    });
    this.auditOperational(scope, 'fulfillment.pick', result.fulfillmentId, orderId, result.changes);
    return this.detail(scope, orderId);
  }

  async pack(
    scope: FulfillmentCenterScope,
    orderId: string,
    dto: RecordFulfillmentQuantitiesDto,
  ) {
    this.assertUniqueInputs(dto.items);
    const result = await this.serializable(async (tx) => {
      const fulfillment = await this.loadForWrite(tx, scope, orderId);
      if (fulfillment.status !== FulfillmentStatus.PICKING) {
        throw new BadRequestException('Packing is allowed only in PICKING state');
      }
      const changes = [];
      for (const input of dto.items) {
        this.assertQuantity(input.quantity);
        const item = this.itemForInput(fulfillment, input.orderItemId);
        this.assertEvidence(scope, fulfillment.order, fulfillment, item);
        const note = this.safeText(input.operationalNote, 500);
        if (input.quantity > item.pickedQuantity) {
          throw new BadRequestException('Packed quantity cannot exceed picked quantity');
        }
        if (input.quantity > 0 && item.pickedQuantity === 0) {
          throw new BadRequestException('Item must be picked before it can be packed');
        }
        const before = item.packedQuantity;
        const updated = await tx.fulfillmentItem.update({
          where: { id: item.id },
          data: {
            packedQuantity: input.quantity,
            packedAt: input.quantity > 0 ? new Date() : null,
            ...(note !== undefined ? { operationalNote: note } : {}),
          },
        });
        changes.push({ orderItemId: item.orderItemId, before, after: updated.packedQuantity });
      }
      return { fulfillmentId: fulfillment.id, changes };
    });
    this.auditOperational(scope, 'fulfillment.pack', result.fulfillmentId, orderId, result.changes);
    return this.detail(scope, orderId);
  }

  async reportShortage(
    scope: FulfillmentCenterScope,
    orderId: string,
    dto: ReportFulfillmentShortageDto,
  ) {
    this.assertQuantity(dto.shortageQuantity);
    const result = await this.serializable(async (tx) => {
      const fulfillment = await this.loadForWrite(tx, scope, orderId);
      if (
        [
          FulfillmentStatus.READY,
          FulfillmentStatus.RELEASED,
          FulfillmentStatus.CANCELLED,
        ].includes(fulfillment.status)
      ) {
        throw new BadRequestException('Shortage cannot be changed after fulfillment is ready');
      }
      const item = this.itemForInput(fulfillment, dto.orderItemId);
      this.assertEvidence(scope, fulfillment.order, fulfillment, item);
      if (dto.shortageQuantity > item.orderItem.quantity) {
        throw new BadRequestException('Shortage quantity exceeds ordered quantity');
      }
      if (dto.shortageQuantity + item.pickedQuantity > item.orderItem.quantity) {
        throw new BadRequestException('Picked and shortage quantities exceed ordered quantity');
      }
      const providedReason = this.safeText(dto.shortageReason, 250);
      const reason = dto.shortageQuantity > 0
        ? providedReason ?? item.shortageReason
        : undefined;
      if (dto.shortageQuantity > 0 && !reason) {
        throw new BadRequestException('A shortage reason is required');
      }
      const note = this.safeText(dto.operationalNote, 500);
      const before = item.shortageQuantity;
      const updated = await tx.fulfillmentItem.update({
        where: { id: item.id },
        data: {
          shortageQuantity: dto.shortageQuantity,
          shortageReason: dto.shortageQuantity > 0 ? reason : null,
          shortageReportedAt: dto.shortageQuantity > 0 ? new Date() : null,
          ...(note !== undefined ? { operationalNote: note } : {}),
        },
      });
      return {
        fulfillmentId: fulfillment.id,
        changes: [{ orderItemId: item.orderItemId, before, after: updated.shortageQuantity }],
      };
    });
    this.auditOperational(
      scope,
      'fulfillment.shortage',
      result.fulfillmentId,
      orderId,
      result.changes,
    );
    return this.detail(scope, orderId);
  }

  async transition(
    scope: FulfillmentCenterScope,
    orderId: string,
    dto: TransitionFulfillmentDto,
  ) {
    const fulfillment = await this.loadForWrite(this.prisma, scope, orderId);
    if (
      (<FulfillmentStatus[]>[
        FulfillmentStatus.RESERVED,
        FulfillmentStatus.PICKING,
        FulfillmentStatus.PACKED,
        FulfillmentStatus.READY,
      ]).includes(dto.to)
    ) {
      this.assertCompleteInitialization(fulfillment);
      for (const item of fulfillment.items) {
        this.assertEvidence(scope, fulfillment.order, fulfillment, item);
      }
    }
    if (
      (<FulfillmentStatus[]>[
        FulfillmentStatus.PACKED,
        FulfillmentStatus.READY,
      ]).includes(dto.to)
    ) {
      this.assertReady(fulfillment);
    }
    if (dto.to === FulfillmentStatus.RELEASED) {
      const shipment = await this.prisma.shipment.findFirst({
        where: {
          tenantId: scope.tenantId,
          orderId,
          warehouseId: fulfillment.warehouseId ?? undefined,
          status: { not: 'CANCELLED' },
        },
        select: { id: true },
      });
      if (!shipment) {
        throw new BadRequestException('Fulfillment cannot be released before shipment handoff');
      }
    }

    return this.transitions.transitionFulfillment({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      actorId: scope.userId,
      orderId,
      to: dto.to,
      warehouseId: fulfillment.warehouseId ?? undefined,
    });
  }

  async createShipment(
    scope: FulfillmentCenterScope,
    orderId: string,
    courierAccountId: string,
  ) {
    const fulfillment = await this.loadForWrite(this.prisma, scope, orderId);
    if (fulfillment.status !== FulfillmentStatus.READY) {
      throw new BadRequestException('Only READY fulfillment can be handed to shipment');
    }
    this.assertReady(fulfillment);
    const shipment = await this.shipmentHandoff.handoff(
      {
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        actorId: scope.userId,
      },
      orderId,
      courierAccountId,
    );
    void this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.userId,
      membershipId: scope.membershipId,
      module: 'FulfillmentCenter',
      action: 'fulfillment.shipment_handoff',
      entityType: 'OrderFulfillment',
      entityId: fulfillment.id,
        metadata: { orderId, shipmentId: shipment.id, courierAccountId },
    });
    return shipment;
  }

  private async loadForWrite(
    client: Prisma.TransactionClient | PrismaService,
    scope: FulfillmentCenterScope,
    orderId: string,
  ): Promise<any> {
    const fulfillment = await client.orderFulfillment.findFirst({
      where: {
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        orderId,
      },
      include: {
        warehouse: true,
        order: { include: { items: true } },
        items: {
          include: {
            orderItem: true,
            inventory: true,
            inventoryReservation: true,
          },
        },
      },
    });
    if (
      !fulfillment ||
      fulfillment.order.deletedAt ||
      fulfillment.order.tenantId !== scope.tenantId ||
      fulfillment.order.storeId !== scope.storeId
    ) {
      throw new NotFoundException('Initialized fulfillment not found in tenant/store scope');
    }
    if (
      !fulfillment.warehouseId ||
      !fulfillment.warehouse ||
      fulfillment.warehouse.tenantId !== scope.tenantId ||
      fulfillment.warehouse.storeId !== scope.storeId ||
      fulfillment.order.warehouseId !== fulfillment.warehouseId ||
      !fulfillment.warehouse.isActive ||
      fulfillment.warehouse.deletedAt
    ) {
      throw new BadRequestException('Fulfillment warehouse scope is invalid');
    }
    return fulfillment;
  }

  private assertEvidence(
    scope: FulfillmentCenterScope,
    order: any,
    fulfillment: any,
    item: any,
  ): void {
    const inventory = item.inventory;
    const reservation = item.inventoryReservation;
    const orderLevelReservationIsUnambiguous =
      reservation?.referenceId === order.id &&
      order.items.filter(
        (candidate: any) =>
          candidate.productVariantId === item.orderItem?.productVariantId,
      ).length === 1;
    if (
      item.tenantId !== scope.tenantId ||
      item.storeId !== scope.storeId ||
      item.fulfillmentId !== fulfillment.id ||
      item.orderItem?.orderId !== order.id ||
      !inventory ||
      item.inventoryId !== inventory.id ||
      inventory.tenantId !== scope.tenantId ||
      inventory.warehouseId !== fulfillment.warehouseId ||
      inventory.productVariantId !== item.orderItem?.productVariantId ||
      !reservation ||
      item.inventoryReservationId !== reservation.id ||
      reservation.tenantId !== scope.tenantId ||
      reservation.inventoryId !== inventory.id ||
      reservation.referenceType !== InventoryReferenceType.ORDER ||
      !(
        reservation.referenceId === item.orderItemId ||
        orderLevelReservationIsUnambiguous
      ) ||
      reservation.status !== ReservationStatus.CREATED ||
      (reservation.expiresAt && reservation.expiresAt <= new Date()) ||
      reservation.quantity < item.orderItem.quantity ||
      inventory.reserved < reservation.quantity
    ) {
      throw new BadRequestException(
        `Reservation evidence is missing or inconsistent for order item ${item.orderItemId}`,
      );
    }
  }

  private assertCompleteInitialization(fulfillment: any): void {
    const orderItemIds = new Set<string>(
      fulfillment.order.items.map((item: any) => item.id),
    );
    const initializedIds = new Set<string>(
      fulfillment.items.map((item: any) => item.orderItemId),
    );
    if (
      orderItemIds.size === 0 ||
      orderItemIds.size !== initializedIds.size ||
      [...orderItemIds].some((id) => !initializedIds.has(id))
    ) {
      throw new BadRequestException('Every order item must be safely initialized');
    }
  }

  private assertReady(fulfillment: any): void {
    this.assertCompleteInitialization(fulfillment);
    for (const item of fulfillment.items) {
      if (item.shortageQuantity > 0) {
        throw new BadRequestException('Active shortages block READY fulfillment');
      }
      if (
        item.pickedQuantity < item.orderItem.quantity ||
        item.packedQuantity !== item.orderItem.quantity
      ) {
        throw new BadRequestException('Every order item must be fully picked and packed');
      }
    }
  }

  private itemForInput(fulfillment: any, orderItemId: string): any {
    const item = fulfillment.items.find(
      (candidate: any) => candidate.orderItemId === orderItemId,
    );
    if (!item) {
      throw new BadRequestException('Order item is not part of this fulfillment');
    }
    return item;
  }

  private assertUniqueInputs(items: FulfillmentQuantityInput[]): void {
    if (!items.length) throw new BadRequestException('At least one item is required');
    const ids = new Set(items.map((item) => item.orderItemId));
    if (ids.size !== items.length) {
      throw new BadRequestException('Each order item may appear only once per request');
    }
  }

  private assertQuantity(quantity: number): void {
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      throw new BadRequestException('Fulfillment quantities must be non-negative integers');
    }
  }

  private async serializable<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error: any) {
      if (error?.code === 'P2034') {
        throw new ConflictException(
          'Fulfillment changed concurrently; retry the absolute-state operation',
        );
      }
      throw error;
    }
  }

  private auditOperational(
    scope: FulfillmentCenterScope,
    action: string,
    fulfillmentId: string,
    orderId: string,
    changes: Array<{ orderItemId: string; before: number; after: number }>,
  ): void {
    void this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.userId,
      membershipId: scope.membershipId,
      module: 'FulfillmentCenter',
      action,
      entityType: 'OrderFulfillment',
      entityId: fulfillmentId,
      metadata: { orderId, changes },
    });
  }
}
