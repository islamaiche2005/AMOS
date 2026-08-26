import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CodStatus,
  ConfirmationStatus,
  FulfillmentStatus,
  ReturnStatus,
  ShipmentSource,
  ShipmentStatus,
} from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { OutboxService } from "../outbox/outbox.service";
type Scope = { tenantId: string; storeId: string; actorId?: string };
const c: any = {
  PENDING: ["ATTEMPTING", "CONFIRMED", "REJECTED", "EXPIRED"],
  ATTEMPTING: ["CONFIRMED", "REJECTED", "EXPIRED"],
  NOT_REQUIRED: [],
  CONFIRMED: [],
  REJECTED: [],
  EXPIRED: [],
};
const f: any = {
  UNALLOCATED: ["RESERVED", "CANCELLED"],
  RESERVED: ["PICKING", "CANCELLED"],
  PICKING: ["PACKED", "CANCELLED"],
  PACKED: ["READY", "CANCELLED"],
  READY: ["RELEASED", "CANCELLED"],
  RELEASED: [],
  CANCELLED: [],
};
export const RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  REQUESTED: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["RECEIVED", "CANCELLED"],
  RECEIVED: ["INSPECTED"],
  INSPECTED: ["RESTOCKED", "DAMAGED", "CLOSED"],
  RESTOCKED: ["CLOSED"],
  DAMAGED: ["CLOSED"],
  CLOSED: [],
  CANCELLED: [],
};
const d: any = {
  COD_EXPECTED: ["COD_COLLECTED", "COD_VOIDED"],
  COD_COLLECTED: ["COD_UNSETTLED"],
  COD_UNSETTLED: ["COD_READY_FOR_PAYOUT"],
  COD_READY_FOR_PAYOUT: ["COD_SETTLED"],
  COD_SETTLED: [],
  COD_VOIDED: [],
};

export const SHIPMENT_TRANSITIONS: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  DRAFT: ["PENDING", "CREATED", "CANCELLED", "FAILED"],
  PENDING: [
    "CREATED",
    "WAITING_PICKUP",
    "PICKED_UP",
    "IN_TRANSIT",
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "CANCELLED",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  CREATED: [
    "WAITING_PICKUP",
    "PICKED_UP",
    "IN_TRANSIT",
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "CANCELLED",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  WAITING_PICKUP: [
    "PICKED_UP",
    "IN_TRANSIT",
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "CANCELLED",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  PICKED_UP: [
    "IN_TRANSIT",
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "RETURNING",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  IN_TRANSIT: [
    "AT_SORTING_CENTER",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "RETURNING",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  AT_SORTING_CENTER: [
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "RETURNING",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  OUT_FOR_DELIVERY: [
    "DELIVERED",
    "DELIVERY_FAILED",
    "RETURNING",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  DELIVERY_FAILED: [
    "OUT_FOR_DELIVERY",
    "RETURNING",
    "RETURNED",
    "FAILED",
    "LOST",
    "DAMAGED",
  ],
  DELIVERED: ["RETURNING", "RETURNED"],
  RETURNING: ["RETURNED", "FAILED", "LOST", "DAMAGED"],
  RETURNED: [],
  FAILED: [],
  CANCELLED: [],
  LOST: [],
  DAMAGED: [],
};
@Injectable()
export class OperationalStateTransitionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private outbox: OutboxService,
  ) {}
  private ok(a: string, b: string, m: any, n: string) {
    if (a === b || !m[a]?.includes(b))
      throw new BadRequestException(`Invalid ${n} transition: ${a} -> ${b}`);
  }
  private async order(tx: any, s: Scope, id: string) {
    const x = await tx.order.findFirst({
      where: { id, tenantId: s.tenantId, storeId: s.storeId, deletedAt: null },
    });
    if (!x)
      throw new NotFoundException("Order not found in tenant/store scope");
    return x;
  }
  private emit(
    tx: any,
    s: Scope,
    type: string,
    aggregateType: string,
    id: string,
    from: string,
    to: string,
    extra: any = {},
  ) {
    return this.outbox.write(
      tx,
      this.outbox.build({
        eventType: type,
        eventVersion: 1,
        tenantId: s.tenantId,
        storeId: s.storeId,
        aggregateType,
        aggregateId: id,
        actorId: s.actorId,
        payload: { previousState: from, newState: to, ...extra },
      }),
    );
  }
  private log(s: Scope, a: string, id: string, b: any, x: any) {
    return this.audit.logAction({
      tenantId: s.tenantId,
      storeId: s.storeId,
      userId: s.actorId,
      module: "OperationalStates",
      action: a,
      entityType: "OperationalState",
      entityId: id,
      before: b,
      after: x,
    });
  }
  async transitionConfirmation(
    s: Scope & {
      orderId: string;
      to: ConfirmationStatus;
      channel?: string;
      notes?: string;
      reason?: string;
    },
  ) {
    const z = await this.prisma.$transaction(async (tx) => {
      await this.order(tx, s, s.orderId);
      let x = await tx.orderConfirmation.findUnique({
        where: { orderId: s.orderId },
      });
      if (!x)
        x = await tx.orderConfirmation.create({
          data: {
            tenantId: s.tenantId,
            storeId: s.storeId,
            orderId: s.orderId,
          },
        });
      this.ok(x.status, s.to, c, "confirmation");
      const now = new Date(),
        u = await tx.orderConfirmation.update({
          where: { id: x.id },
          data: {
            status: s.to,
            attemptCount: { increment: 1 },
            lastAttemptAt: now,
            confirmedAt: s.to === "CONFIRMED" ? now : undefined,
            rejectedAt: s.to === "REJECTED" ? now : undefined,
            reason: s.reason,
          },
        });
      await tx.confirmationAttempt.create({
        data: {
          tenantId: s.tenantId,
          storeId: s.storeId,
          confirmationId: x.id,
          outcome: s.to,
          channel: s.channel,
          notes: s.notes,
          actorId: s.actorId,
        },
      });
      await this.emit(
        tx,
        s,
        "order.confirmation.changed.v1",
        "OrderConfirmation",
        x.id,
        x.status,
        s.to,
      );
      return { x, u };
    });
    await this.log(s, "confirmation.transition", z.u.id, z.x, z.u);
    return z.u;
  }
  async transitionFulfillment(
    s: Scope & { orderId: string; to: FulfillmentStatus; warehouseId?: string },
  ) {
    const z = await this.prisma.$transaction(async (tx) => {
      await this.order(tx, s, s.orderId);
      let x = await tx.orderFulfillment.findUnique({
        where: { orderId: s.orderId },
      });
      if (!x)
        x = await tx.orderFulfillment.create({
          data: {
            tenantId: s.tenantId,
            storeId: s.storeId,
            orderId: s.orderId,
            warehouseId: s.warehouseId,
          },
        });
      this.ok(x.status, s.to, f, "fulfillment");
      const n = new Date(),
        t: any = {
          RESERVED: { reservedAt: n },
          PICKING: { pickedAt: n },
          PACKED: { packedAt: n },
          READY: { readyAt: n },
          RELEASED: { releasedAt: n },
        },
        u = await tx.orderFulfillment.update({
          where: { id: x.id },
          data: { status: s.to, ...t[s.to] },
        });
      await this.emit(
        tx,
        s,
        "order.fulfillment.changed.v1",
        "OrderFulfillment",
        x.id,
        x.status,
        s.to,
      );
      return { x, u };
    });
    await this.log(s, "fulfillment.transition", z.u.id, z.x, z.u);
    return z.u;
  }
  async transitionReturn(s: Scope & { returnId: string; to: ReturnStatus }) {
    const z = await this.prisma.$transaction(async (tx) => {
      const x = await tx.orderReturn.findFirst({
        where: { id: s.returnId, tenantId: s.tenantId, storeId: s.storeId },
      });
      if (!x)
        throw new NotFoundException("Return not found in tenant/store scope");
      this.ok(x.status, s.to, RETURN_TRANSITIONS, "return");
      const n = new Date(),
        u = await tx.orderReturn.update({
          where: { id: x.id },
          data: {
            status: s.to,
            receivedAt: s.to === "RECEIVED" ? n : undefined,
            inspectedAt: s.to === "INSPECTED" ? n : undefined,
            closedAt: s.to === "CLOSED" ? n : undefined,
          },
        });
      await this.emit(
        tx,
        s,
        "order.return.changed.v1",
        "OrderReturn",
        x.id,
        x.status,
        s.to,
      );
      return { x, u };
    });
    await this.log(s, "return.transition", z.u.id, z.x, z.u);
    return z.u;
  }
  async transitionCod(s: Scope & { orderId: string; to: CodStatus }) {
    const z = await this.prisma.$transaction(async (tx) => {
      await this.order(tx, s, s.orderId);
      const x = await tx.codSettlement.findUnique({
        where: { orderId: s.orderId },
      });
      if (!x) throw new NotFoundException("COD settlement not found");
      this.ok(x.status, s.to, d, "COD");
      const n = new Date(),
        u = await tx.codSettlement.update({
          where: { id: x.id },
          data: {
            status: s.to,
            collectedAt: s.to === "COD_COLLECTED" ? n : undefined,
            settledAt: s.to === "COD_SETTLED" ? n : undefined,
          },
        });
      await this.emit(
        tx,
        s,
        "order.cod.changed.v1",
        "CodSettlement",
        x.id,
        x.status,
        s.to,
      );
      return { x, u };
    });
    await this.log(s, "cod.transition", z.u.id, z.x, z.u);
    return z.u;
  }
  async transitionShipment(
    s: Scope & {
      shipmentId: string;
      to: ShipmentStatus;
      source: ShipmentSource;
      providerRawStatus?: string;
      eventId?: string;
      reason?: string;
    },
  ) {
    const z = await this.prisma.$transaction(async (tx) => {
      const x = await tx.shipment.findFirst({
        where: {
          id: s.shipmentId,
          tenantId: s.tenantId,
          order: { storeId: s.storeId },
        },
      });
      if (!x)
        throw new NotFoundException("Shipment not found in tenant/store scope");
      if (
        s.eventId &&
        (await tx.shipmentStatusHistory.findUnique({
          where: { eventId: s.eventId },
        }))
      )
        return { x, u: x, changed: false };
      if (x.canonicalStatus === s.to) {
        if (!s.providerRawStatus) return { x, u: x, changed: false };
        const u = await tx.shipment.update({
          where: { id: x.id },
          data: {
            providerRawStatus: s.providerRawStatus,
            providerRawStatusAt: new Date(),
            history: {
              create: {
                status: s.to,
                canonicalStatus: s.to,
                providerRawStatus: s.providerRawStatus,
                eventId: s.eventId,
                source: s.source,
                reason: s.reason,
              },
            },
          },
        });
        return { x, u, changed: false };
      }
      this.ok(x.canonicalStatus, s.to, SHIPMENT_TRANSITIONS, "shipment");
      const changed = await tx.shipment.updateMany({
        where: {
          id: x.id,
          tenantId: s.tenantId,
          canonicalStatus: x.canonicalStatus,
        },
        data: {
          canonicalStatus: s.to,
          status: s.to,
          providerRawStatus: s.providerRawStatus,
          providerRawStatusAt: s.providerRawStatus ? new Date() : undefined,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException("Shipment state changed concurrently");
      }
      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: x.id,
          status: s.to,
          canonicalStatus: s.to,
          providerRawStatus: s.providerRawStatus,
          eventId: s.eventId,
          source: s.source,
          reason: s.reason,
        },
      });
      const u = await tx.shipment.findUniqueOrThrow({ where: { id: x.id } });
      await this.emit(
        tx,
        s,
        "shipment.status.changed.v1",
        "Shipment",
        x.id,
        x.canonicalStatus,
        s.to,
        { providerRawStatus: s.providerRawStatus },
      );
      return { x, u, changed: true };
    });
    if (z.changed)
      await this.log(s, "shipment.transition", z.u.id, z.x, z.u);
    return z.u;
  }
}
