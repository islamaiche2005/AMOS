import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryReferenceType,
  OrderStatus,
  Prisma,
  ReturnDisposition,
  ReturnStatus,
  ShipmentStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  InventoryOperationsService,
  ReturnedInventoryLine,
} from '../inventory/inventory-operations.service';
import { OutboxService } from '../outbox/outbox.service';
import { RETURN_TRANSITIONS } from '../operational-states/operational-state-transitions.service';
import {
  CreateReturnDto,
  InspectReturnDto,
  ReceiveReturnDto,
  ReturnActionNoteDto,
  ReturnOperationsQueryDto,
} from './dto/return-operations.dto';
import { ReturnOperationsScope } from './return-operations.types';

const ELIGIBLE_ORDER_STATES: OrderStatus[] = [
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
  OrderStatus.RETURN_REQUESTED,
  OrderStatus.RETURNED,
];
const ELIGIBLE_SHIPMENT_STATES: ShipmentStatus[] = [
  ShipmentStatus.DELIVERED,
  ShipmentStatus.RETURNING,
  ShipmentStatus.RETURNED,
];
const SUPPORTED_DISPOSITIONS: ReturnDisposition[] = [
  ReturnDisposition.RESTOCK,
  ReturnDisposition.DAMAGED,
];

@Injectable()
export class ReturnOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryOperationsService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async list(scope: ReturnOperationsScope, query: ReturnOperationsQueryDto) {
    await this.assertStore(this.prisma, scope);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const createdAt = this.dateRange(query.createdFrom, query.createdTo);
    if (query.warehouseId) await this.assertWarehouse(this.prisma, scope, query.warehouseId, false);
    const where: Prisma.OrderReturnWhereInput = {
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(query.orderReference?.trim()
        ? {
            order: {
              is: {
                tenantId: scope.tenantId,
                storeId: scope.storeId,
                orderNumber: { contains: query.orderReference.trim(), mode: 'insensitive' },
              },
            },
          }
        : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(query.received === true
        ? { receivedAt: { not: null } }
        : query.received === false
          ? { receivedAt: null }
          : {}),
      ...(query.inspectionPending === true ? { status: ReturnStatus.RECEIVED } : {}),
    };
    const [records, total] = await Promise.all([
      this.prisma.orderReturn.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          status: true,
          reason: true,
          warehouseId: true,
          receivedAt: true,
          inspectedAt: true,
          closedAt: true,
          createdAt: true,
          updatedAt: true,
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              customer: {
                select: { firstName: true, lastName: true, phonePrimary: true },
              },
              address: { select: { customerName: true, customerPhone: true } },
            },
          },
          shipment: { select: { id: true, canonicalStatus: true } },
          warehouse: { select: { id: true, name: true, code: true } },
          items: { select: { quantity: true, disposition: true } },
        },
      }),
      this.prisma.orderReturn.count({ where }),
    ]);
    return {
      items: records.map((record) => ({
        id: record.id,
        status: record.status,
        reason: record.reason,
        order: {
          id: record.order.id,
          reference: record.order.orderNumber,
          state: record.order.status,
        },
        customer: {
          name:
            record.order.address?.customerName ||
            [record.order.customer?.firstName, record.order.customer?.lastName]
              .filter(Boolean)
              .join(' ') ||
            null,
          maskedPhone: this.maskPhone(
            record.order.address?.customerPhone ?? record.order.customer?.phonePrimary,
          ),
        },
        shipment: record.shipment,
        warehouse: record.warehouse,
        quantities: this.quantitySummary(record.items),
        receivedAt: record.receivedAt,
        inspectedAt: record.inspectedAt,
        closedAt: record.closedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async detail(scope: ReturnOperationsScope, returnId: string) {
    await this.assertStore(this.prisma, scope);
    const record = await this.prisma.orderReturn.findFirst({
      where: { id: returnId, tenantId: scope.tenantId, storeId: scope.storeId },
      select: {
        id: true,
        tenantId: true,
        storeId: true,
        status: true,
        reason: true,
        receivedAt: true,
        inspectedAt: true,
        closedAt: true,
        createdAt: true,
        updatedAt: true,
        warehouse: { select: { id: true, name: true, code: true } },
        shipment: {
          select: {
            id: true,
            canonicalStatus: true,
            providerRawStatusAt: true,
            packages: {
              orderBy: { packageNumber: 'asc' },
              take: 1,
              select: { trackingNumber: true },
            },
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            currency: true,
            createdAt: true,
            codSettlement: { select: { status: true } },
            customer: { select: { firstName: true, lastName: true, phonePrimary: true } },
            address: {
              select: {
                customerName: true,
                customerPhone: true,
                communeId: true,
                wilaya: { select: { code: true, nameAr: true, nameFr: true } },
              },
            },
          },
        },
        items: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            orderItemId: true,
            variantId: true,
            quantity: true,
            disposition: true,
            createdAt: true,
            updatedAt: true,
            orderItem: {
              select: {
                productName: true,
                variantName: true,
                selectedAttributes: true,
                sku: true,
                quantity: true,
                unitPrice: true,
                totalPrice: true,
                currency: true,
              },
            },
          },
        },
      },
    });
    if (!record) throw new NotFoundException('Return not found in tenant/store scope');

    const [events, movements] = await Promise.all([
      this.prisma.outboxEvent.findMany({
        where: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          aggregateType: 'OrderReturn',
          aggregateId: returnId,
        },
        select: { id: true, eventType: true, payload: true, createdAt: true },
        take: 50,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.inventoryMovement.findMany({
        where: {
          tenantId: scope.tenantId,
          referenceType: InventoryReferenceType.RETURN,
          referenceId: returnId,
          warehouse: { tenantId: scope.tenantId, storeId: scope.storeId },
        },
        select: {
          id: true,
          type: true,
          quantity: true,
          reason: true,
          warehouseId: true,
          variantId: true,
          timestamp: true,
        },
        take: 100,
        orderBy: [{ timestamp: 'asc' }, { id: 'asc' }],
      }),
    ]);

    return {
      id: record.id,
      status: record.status,
      reason: record.reason,
      order: {
        id: record.order.id,
        reference: record.order.orderNumber,
        state: record.order.status,
        currency: record.order.currency,
        createdAt: record.order.createdAt,
      },
      customer: {
        name:
          record.order.address?.customerName ||
          [record.order.customer?.firstName, record.order.customer?.lastName]
            .filter(Boolean)
            .join(' ') ||
          null,
        maskedPhone: this.maskPhone(
          record.order.address?.customerPhone ?? record.order.customer?.phonePrimary,
        ),
        location: {
          wilaya: record.order.address?.wilaya ?? null,
          commune: record.order.address?.communeId ?? null,
        },
      },
      shipment: record.shipment
        ? {
            id: record.shipment.id,
            state: record.shipment.canonicalStatus,
            trackingNumber: record.shipment.packages[0]?.trackingNumber ?? null,
            providerEvidenceAt: record.shipment.providerRawStatusAt,
          }
        : null,
      cod: record.order.codSettlement
        ? { state: record.order.codSettlement.status, unaffectedByReturnState: true }
        : null,
      warehouse: record.warehouse,
      items: record.items.map((item) => ({
        id: item.id,
        orderItemId: item.orderItemId,
        variantId: item.variantId,
        quantity: item.quantity,
        disposition: item.disposition,
        snapshot: {
          productName: item.orderItem.productName,
          variantName: item.orderItem.variantName,
          selectedAttributes: Array.isArray(item.orderItem.selectedAttributes)
            ? item.orderItem.selectedAttributes
            : [],
          sku: item.orderItem.sku,
          orderedQuantity: item.orderItem.quantity,
          unitPrice: Number(item.orderItem.unitPrice),
          lineTotal: Number(item.orderItem.totalPrice),
          currency: item.orderItem.currency,
        },
      })),
      quantities: this.quantitySummary(record.items),
      timeline: [
        ...events.map((event) => ({
          id: event.id,
          kind: 'STATE',
          eventType: event.eventType,
          previousState: this.payloadState(event.payload, 'previousState'),
          newState: this.payloadState(event.payload, 'newState'),
          occurredAt: event.createdAt,
        })),
        ...movements.map((movement) => ({
          id: movement.id,
          kind: 'INVENTORY',
          eventType: movement.type,
          quantity: movement.quantity,
          reason: movement.reason,
          warehouseId: movement.warehouseId,
          variantId: movement.variantId,
          occurredAt: movement.timestamp,
        })),
      ].sort((left, right) =>
        new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime(),
      ),
      receivedAt: record.receivedAt,
      inspectedAt: record.inspectedAt,
      closedAt: record.closedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  async create(scope: ReturnOperationsScope, dto: CreateReturnDto) {
    const reason = dto.reason?.trim();
    if (!reason) throw new BadRequestException('Return reason is required');
    this.assertUnique(dto.items.map((item) => item.orderItemId), 'Duplicate order items are not allowed');
    const result = await this.serializable(async (tx) => {
      await this.assertStore(tx, scope);
      const order = await tx.order.findFirst({
        where: {
          id: dto.orderId,
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          deletedAt: null,
        },
        select: {
          id: true,
          status: true,
          items: {
            select: { id: true, quantity: true, productVariantId: true },
          },
          shipments: {
            where: { tenantId: scope.tenantId },
            select: { id: true, canonicalStatus: true },
          },
        },
      });
      if (!order) throw new NotFoundException('Order not found in tenant/store scope');
      const shipment = dto.shipmentId
        ? order.shipments.find((candidate) => candidate.id === dto.shipmentId)
        : null;
      if (dto.shipmentId && !shipment) {
        throw new BadRequestException('Shipment does not belong to the return order');
      }
      const shipmentEvidence = dto.shipmentId
        ? Boolean(shipment && ELIGIBLE_SHIPMENT_STATES.includes(shipment.canonicalStatus))
        : order.shipments.some((candidate) =>
            ELIGIBLE_SHIPMENT_STATES.includes(candidate.canonicalStatus),
          );
      if (!ELIGIBLE_ORDER_STATES.includes(order.status) && !shipmentEvidence) {
        throw new BadRequestException('Order lacks delivered or returnable shipment evidence');
      }

      const orderItems = new Map(order.items.map((item) => [item.id, item]));
      const prior = await tx.orderReturnItem.groupBy({
        by: ['orderItemId'],
        where: {
          orderItemId: { in: dto.items.map((item) => item.orderItemId) },
          return: {
            tenantId: scope.tenantId,
            storeId: scope.storeId,
            status: { not: ReturnStatus.CANCELLED },
          },
        },
        _sum: { quantity: true },
      });
      const alreadyReturned = new Map(
        prior.map((item) => [item.orderItemId, item._sum.quantity ?? 0]),
      );
      for (const requested of dto.items) {
        const item = orderItems.get(requested.orderItemId);
        if (!item || !item.productVariantId) {
          throw new BadRequestException('Return item is not traceable to an order variant');
        }
        if (!Number.isSafeInteger(requested.quantity) || requested.quantity <= 0) {
          throw new BadRequestException('Return quantity must be a positive integer');
        }
        const remaining = item.quantity - (alreadyReturned.get(item.id) ?? 0);
        if (requested.quantity > remaining) {
          throw new BadRequestException('Return quantity exceeds remaining returnable quantity');
        }
      }

      const created = await tx.orderReturn.create({
        data: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          orderId: order.id,
          shipmentId: dto.shipmentId ?? null,
          reason,
          items: {
            create: dto.items.map((requested) => ({
              orderItemId: requested.orderItemId,
              variantId: orderItems.get(requested.orderItemId)!.productVariantId!,
              quantity: requested.quantity,
            })),
          },
        },
        select: { id: true },
      });
      await this.writeEvent(tx, scope, created.id, null, ReturnStatus.REQUESTED, {
        orderId: order.id,
        shipmentId: dto.shipmentId ?? null,
        items: dto.items,
      });
      return { returnId: created.id, orderId: order.id };
    });
    await this.recordAudit(scope, 'returns.create', result.returnId, {
      orderId: result.orderId,
      itemCount: dto.items.length,
      quantities: dto.items.map((item) => ({
        orderItemId: item.orderItemId,
        quantity: item.quantity,
      })),
      reason,
    });
    return this.detail(scope, result.returnId);
  }

  async markInTransit(
    scope: ReturnOperationsScope,
    returnId: string,
    dto: ReturnActionNoteDto,
  ) {
    return this.transition(scope, returnId, ReturnStatus.IN_TRANSIT, dto.note, 'returns.transit');
  }

  async receive(scope: ReturnOperationsScope, returnId: string, dto: ReceiveReturnDto) {
    this.assertUnique(dto.items.map((item) => item.returnItemId), 'Duplicate return items are not allowed');
    const result = await this.serializable(async (tx) => {
      const record = await this.findScopedReturn(tx, scope, returnId);
      if (!record) throw new NotFoundException('Return not found in tenant/store scope');
      this.assertReceiptLines(record.items, dto.items);
      if (
        ([
          ReturnStatus.RECEIVED,
          ReturnStatus.INSPECTED,
          ReturnStatus.RESTOCKED,
          ReturnStatus.DAMAGED,
          ReturnStatus.CLOSED,
        ] as ReturnStatus[]).includes(record.status)
      ) {
        if (record.warehouseId !== dto.warehouseId) {
          throw new ConflictException('Return was already received into another warehouse');
        }
        return { returnId, idempotent: true, movementIds: [] as string[] };
      }
      this.assertTransition(record.status, ReturnStatus.RECEIVED);
      await this.assertWarehouse(tx, scope, dto.warehouseId);
      const claimed = await tx.orderReturn.updateMany({
        where: {
          id: returnId,
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          status: record.status,
        },
        data: {
          status: ReturnStatus.RECEIVED,
          warehouseId: dto.warehouseId,
          receivedAt: new Date(),
        },
      });
      if (claimed.count !== 1) throw this.retryableConflict();
      const movements = await this.inventory.stageReturnReceipt(
        tx,
        scope,
        dto.warehouseId,
        returnId,
        record.items.map((item) => ({
          returnItemId: item.id,
          productVariantId: item.variantId,
          quantity: item.quantity,
        })),
      );
      await this.writeEvent(tx, scope, returnId, record.status, ReturnStatus.RECEIVED, {
        warehouseId: dto.warehouseId,
        movementIds: movements.map((movement) => movement.movementId),
      });
      return {
        returnId,
        idempotent: false,
        movementIds: movements.map((movement) => movement.movementId),
      };
    });
    await this.recordAudit(scope, 'returns.receive', returnId, {
      warehouseId: dto.warehouseId,
      quantities: dto.items,
      movementIds: result.movementIds,
      note: dto.note?.trim(),
      idempotent: result.idempotent,
    });
    return { idempotent: result.idempotent, return: await this.detail(scope, returnId) };
  }

  async inspect(scope: ReturnOperationsScope, returnId: string, dto: InspectReturnDto) {
    this.assertUnique(dto.items.map((item) => item.returnItemId), 'Duplicate return items are not allowed');
    for (const item of dto.items) {
      if (!SUPPORTED_DISPOSITIONS.includes(item.disposition)) {
        throw new BadRequestException('P1-14 supports only RESTOCK or DAMAGED disposition');
      }
    }
    const result = await this.serializable(async (tx) => {
      const record = await this.findScopedReturn(tx, scope, returnId);
      if (!record) throw new NotFoundException('Return not found in tenant/store scope');
      this.assertInspectionLines(record.items, dto.items);
      if (
        ([ReturnStatus.INSPECTED, ReturnStatus.RESTOCKED, ReturnStatus.DAMAGED, ReturnStatus.CLOSED] as ReturnStatus[]).includes(
          record.status,
        )
      ) {
        const requested = new Map(dto.items.map((item) => [item.returnItemId, item.disposition]));
        if (!record.items.every((item) => item.disposition === requested.get(item.id))) {
          throw new ConflictException('Return was already inspected with another disposition');
        }
        return { returnId, idempotent: true, movementIds: [] as string[] };
      }
      this.assertTransition(record.status, ReturnStatus.INSPECTED);
      if (!record.warehouseId) throw new ConflictException('Return receipt warehouse is missing');
      const claimed = await tx.orderReturn.updateMany({
        where: {
          id: returnId,
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          status: ReturnStatus.RECEIVED,
        },
        data: { status: ReturnStatus.INSPECTED, inspectedAt: new Date() },
      });
      if (claimed.count !== 1) throw this.retryableConflict();

      const dispositions = new Map(dto.items.map((item) => [item.returnItemId, item.disposition]));
      for (const item of record.items) {
        const updated = await tx.orderReturnItem.updateMany({
          where: { id: item.id, returnId, disposition: null },
          data: { disposition: dispositions.get(item.id)! },
        });
        if (updated.count !== 1) throw this.retryableConflict();
      }
      const lines: ReturnedInventoryLine[] = record.items.map((item) => ({
        returnItemId: item.id,
        productVariantId: item.variantId,
        quantity: item.quantity,
        disposition: dispositions.get(item.id) as 'RESTOCK' | 'DAMAGED',
      }));
      const movements = await this.inventory.stageReturnInspection(
        tx,
        scope,
        record.warehouseId,
        returnId,
        lines,
      );
      await this.writeEvent(tx, scope, returnId, record.status, ReturnStatus.INSPECTED, {
        warehouseId: record.warehouseId,
        dispositions: dto.items,
        movementIds: movements.map((movement) => movement.movementId),
      });
      return {
        returnId,
        idempotent: false,
        movementIds: movements.map((movement) => movement.movementId),
      };
    });
    await this.recordAudit(scope, 'returns.inspect', returnId, {
      dispositions: dto.items,
      movementIds: result.movementIds,
      note: dto.note?.trim(),
      idempotent: result.idempotent,
    });
    return { idempotent: result.idempotent, return: await this.detail(scope, returnId) };
  }

  async close(scope: ReturnOperationsScope, returnId: string, dto: ReturnActionNoteDto) {
    return this.transition(scope, returnId, ReturnStatus.CLOSED, dto.note, 'returns.close');
  }

  private async transition(
    scope: ReturnOperationsScope,
    returnId: string,
    to: ReturnStatus,
    note: string | undefined,
    action: string,
  ) {
    const result = await this.serializable(async (tx) => {
      const record = await this.findScopedReturn(tx, scope, returnId);
      if (!record) throw new NotFoundException('Return not found in tenant/store scope');
      if (record.status === to) return { returnId, idempotent: true };
      this.assertTransition(record.status, to);
      const updated = await tx.orderReturn.updateMany({
        where: {
          id: returnId,
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          status: record.status,
        },
        data: {
          status: to,
          ...(to === ReturnStatus.CLOSED ? { closedAt: new Date() } : {}),
        },
      });
      if (updated.count !== 1) throw this.retryableConflict();
      await this.writeEvent(tx, scope, returnId, record.status, to);
      return { returnId, idempotent: false };
    });
    await this.recordAudit(scope, action, returnId, {
      newState: to,
      note: note?.trim(),
      idempotent: result.idempotent,
    });
    return { idempotent: result.idempotent, return: await this.detail(scope, returnId) };
  }

  private async findScopedReturn(
    tx: Prisma.TransactionClient,
    scope: ReturnOperationsScope,
    returnId: string,
  ) {
    return tx.orderReturn.findFirst({
      where: { id: returnId, tenantId: scope.tenantId, storeId: scope.storeId },
      select: {
        id: true,
        status: true,
        warehouseId: true,
        items: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true, orderItemId: true, variantId: true, quantity: true, disposition: true },
        },
      },
    });
  }

  private async writeEvent(
    tx: Prisma.TransactionClient,
    scope: ReturnOperationsScope,
    returnId: string,
    previousState: ReturnStatus | null,
    newState: ReturnStatus,
    extra: Record<string, unknown> = {},
  ) {
    await this.outbox.write(
      tx,
      this.outbox.build({
        eventType: 'order.return.changed.v1',
        eventVersion: 1,
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        aggregateType: 'OrderReturn',
        aggregateId: returnId,
        actorId: scope.userId,
        payload: { previousState, newState, ...extra },
      }),
    );
  }

  private assertTransition(from: ReturnStatus, to: ReturnStatus) {
    if (from === to || !RETURN_TRANSITIONS[from]?.includes(to)) {
      throw new BadRequestException(`Invalid return transition: ${from} -> ${to}`);
    }
  }

  private assertReceiptLines(
    expected: Array<{ id: string; quantity: number }>,
    received: Array<{ returnItemId: string; quantity: number }>,
  ) {
    const supplied = new Map(received.map((item) => [item.returnItemId, item.quantity]));
    if (
      supplied.size !== expected.length ||
      expected.some((item) => supplied.get(item.id) !== item.quantity)
    ) {
      throw new BadRequestException('Receipt must reconcile exactly with every return item quantity');
    }
  }

  private assertInspectionLines(
    expected: Array<{ id: string }>,
    inspected: Array<{ returnItemId: string }>,
  ) {
    const supplied = new Set(inspected.map((item) => item.returnItemId));
    if (supplied.size !== expected.length || expected.some((item) => !supplied.has(item.id))) {
      throw new BadRequestException('Inspection must classify every received return item');
    }
  }

  private assertUnique(values: string[], message: string) {
    if (new Set(values).size !== values.length) throw new BadRequestException(message);
  }

  private async assertStore(
    client: PrismaService | Prisma.TransactionClient,
    scope: ReturnOperationsScope,
  ) {
    const store = await client.store.findFirst({
      where: {
        id: scope.storeId,
        tenantId: scope.tenantId,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found in tenant scope');
  }

  private async assertWarehouse(
    client: PrismaService | Prisma.TransactionClient,
    scope: ReturnOperationsScope,
    warehouseId: string,
    requireActive = true,
  ) {
    const warehouse = await client.warehouse.findFirst({
      where: {
        id: warehouseId,
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        deletedAt: null,
        ...(requireActive ? { isActive: true, operationalStatus: 'ACTIVE' } : {}),
      },
      select: { id: true },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found in store scope');
  }

  private quantitySummary(items: Array<{ quantity: number; disposition: ReturnDisposition | null }>) {
    return {
      total: items.reduce((sum, item) => sum + item.quantity, 0),
      sellable: items
        .filter((item) => item.disposition === ReturnDisposition.RESTOCK)
        .reduce((sum, item) => sum + item.quantity, 0),
      damaged: items
        .filter((item) => item.disposition === ReturnDisposition.DAMAGED)
        .reduce((sum, item) => sum + item.quantity, 0),
      pendingInspection: items
        .filter((item) => item.disposition === null)
        .reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  private dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
    if (!from && !to) return undefined;
    const range: Prisma.DateTimeFilter = {};
    if (from) range.gte = new Date(from);
    if (to) range.lte = new Date(to);
    if (range.gte && range.lte && range.gte > range.lte) {
      throw new BadRequestException('Return date range is invalid');
    }
    return range;
  }

  private maskPhone(phone?: string | null) {
    if (!phone) return null;
    const normalized = phone.replace(/\s+/g, '');
    return normalized.length <= 4
      ? normalized.replace(/./g, '•')
      : `${'•'.repeat(Math.min(6, normalized.length - 4))}${normalized.slice(-4)}`;
  }

  private payloadState(payload: Prisma.JsonValue, key: string) {
    if (!payload || Array.isArray(payload) || typeof payload !== 'object') return null;
    const value = (payload as Prisma.JsonObject)[key];
    return typeof value === 'string' && value.length <= 64 ? value : null;
  }

  private retryableConflict() {
    const error: any = new Error('Concurrent return update');
    error.code = 'P2034';
    return error;
  }

  private async serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error: any) {
        if (error?.code !== 'P2034' && error?.code !== 'P2002') throw error;
        if (attempt === 3) {
          throw new ConflictException('Return changed concurrently; retry the operation');
        }
      }
    }
    throw new ConflictException('Return operation could not be completed');
  }

  private async recordAudit(
    scope: ReturnOperationsScope,
    action: string,
    returnId: string,
    metadata: Record<string, unknown>,
  ) {
    await this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.userId,
      membershipId: scope.membershipId,
      module: 'ReturnOperations',
      action,
      entityType: 'OrderReturn',
      entityId: returnId,
      metadata,
    });
  }
}
