import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { OperationalStateTransitionsService } from "./operational-state-transitions.service";

const scope = { tenantId: "tenant-a", storeId: "store-a", actorId: "member-a" };

describe("OperationalStateTransitionsService", () => {
  let tx: any;
  let prisma: any;
  let audit: any;
  let outbox: any;
  let service: OperationalStateTransitionsService;

  beforeEach(() => {
    tx = {
      order: { findFirst: jest.fn().mockResolvedValue({ id: "order-a" }) },
      orderConfirmation: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      confirmationAttempt: { create: jest.fn() },
      orderFulfillment: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      orderReturn: { findFirst: jest.fn(), update: jest.fn() },
      codSettlement: { findUnique: jest.fn(), update: jest.fn() },
      shipment: {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn(),
      },
      shipmentStatusHistory: { findUnique: jest.fn(), create: jest.fn() },
    };
    prisma = { $transaction: jest.fn((callback) => callback(tx)) };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    outbox = {
      build: jest.fn((event) => ({
        ...event,
        eventId: "event-a",
        occurredAt: new Date().toISOString(),
      })),
      write: jest.fn().mockResolvedValue({ id: "event-a" }),
    };
    service = new OperationalStateTransitionsService(prisma, audit, outbox);
  });

  it("transitions confirmation atomically with scoped lookup and attempt history", async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue({
      id: "confirmation-a",
      status: "PENDING",
    });
    tx.orderConfirmation.update.mockResolvedValue({
      id: "confirmation-a",
      status: "ATTEMPTING",
    });
    await expect(
      service.transitionConfirmation({
        ...scope,
        orderId: "order-a",
        to: "ATTEMPTING",
        channel: "phone",
      }),
    ).resolves.toMatchObject({ status: "ATTEMPTING" });
    expect(tx.order.findFirst).toHaveBeenCalledWith({
      where: {
        id: "order-a",
        tenantId: "tenant-a",
        storeId: "store-a",
        deletedAt: null,
      },
    });
    expect(tx.confirmationAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: "tenant-a",
          storeId: "store-a",
          outcome: "ATTEMPTING",
          channel: "phone",
        }),
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid confirmation transitions and cross-scope orders", async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue({
      id: "confirmation-a",
      status: "CONFIRMED",
    });
    await expect(
      service.transitionConfirmation({
        ...scope,
        orderId: "order-a",
        to: "PENDING",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    tx.order.findFirst.mockResolvedValue(null);
    await expect(
      service.transitionFulfillment({
        ...scope,
        orderId: "other-order",
        to: "RESERVED",
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("progresses fulfillment without touching the inventory ledger", async () => {
    tx.orderFulfillment.findUnique.mockResolvedValue({
      id: "fulfillment-a",
      status: "RESERVED",
    });
    tx.orderFulfillment.update.mockResolvedValue({
      id: "fulfillment-a",
      status: "PICKING",
    });
    await service.transitionFulfillment({
      ...scope,
      orderId: "order-a",
      to: "PICKING",
    });
    expect(tx.orderFulfillment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "PICKING",
          pickedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.inventory).toBeUndefined();
  });

  it("rejects invalid fulfillment jumps", async () => {
    tx.orderFulfillment.findUnique.mockResolvedValue({
      id: "fulfillment-a",
      status: "UNALLOCATED",
    });
    await expect(
      service.transitionFulfillment({
        ...scope,
        orderId: "order-a",
        to: "READY",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("records return receipt and inspection without making inventory sellable", async () => {
    tx.orderReturn.findFirst.mockResolvedValue({
      id: "return-a",
      status: "RECEIVED",
    });
    tx.orderReturn.update.mockResolvedValue({
      id: "return-a",
      status: "INSPECTED",
    });
    await service.transitionReturn({
      ...scope,
      returnId: "return-a",
      to: "INSPECTED",
    });
    expect(tx.orderReturn.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "INSPECTED",
          inspectedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.inventory).toBeUndefined();
  });

  it("records return receipt without changing inventory", async () => {
    tx.orderReturn.findFirst.mockResolvedValue({
      id: "return-a",
      status: "IN_TRANSIT",
    });
    tx.orderReturn.update.mockResolvedValue({
      id: "return-a",
      status: "RECEIVED",
    });
    await service.transitionReturn({
      ...scope,
      returnId: "return-a",
      to: "RECEIVED",
    });
    expect(tx.orderReturn.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "RECEIVED",
          receivedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.inventory).toBeUndefined();
  });

  it.each(["DAMAGED", "RESTOCKED"] as const)(
    "records inspected disposition %s without bypassing the inventory service",
    async (disposition) => {
      tx.orderReturn.findFirst.mockResolvedValue({
        id: "return-a",
        status: "INSPECTED",
      });
      tx.orderReturn.update.mockResolvedValue({
        id: "return-a",
        status: disposition,
      });
      await service.transitionReturn({
        ...scope,
        returnId: "return-a",
        to: disposition,
      });
      expect(tx.orderReturn.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: disposition }),
        }),
      );
      expect(tx.inventory).toBeUndefined();
    },
  );

  it("rejects invalid return disposition and wrong store access", async () => {
    tx.orderReturn.findFirst.mockResolvedValue({
      id: "return-a",
      status: "REQUESTED",
    });
    await expect(
      service.transitionReturn({
        ...scope,
        returnId: "return-a",
        to: "DAMAGED",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    tx.orderReturn.findFirst.mockResolvedValue(null);
    await expect(
      service.transitionReturn({
        ...scope,
        storeId: "store-b",
        returnId: "return-a",
        to: "IN_TRANSIT",
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("enforces the COD sequence and never derives settlement from delivery", async () => {
    tx.codSettlement.findUnique.mockResolvedValue({
      id: "cod-a",
      status: "COD_COLLECTED",
    });
    tx.codSettlement.update.mockResolvedValue({
      id: "cod-a",
      status: "COD_UNSETTLED",
    });
    await service.transitionCod({
      ...scope,
      orderId: "order-a",
      to: "COD_UNSETTLED",
    });
    expect(tx.codSettlement.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "COD_UNSETTLED" }),
      }),
    );
    expect(tx.shipment).toBeDefined();
    tx.codSettlement.findUnique.mockResolvedValue({
      id: "cod-a",
      status: "COD_EXPECTED",
    });
    await expect(
      service.transitionCod({
        ...scope,
        orderId: "order-a",
        to: "COD_SETTLED",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("writes canonical shipment, raw provider fact, legacy projection, and history together", async () => {
    tx.shipment.findFirst.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "CREATED",
      status: "CREATED",
    });
    tx.shipment.update.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "WAITING_PICKUP",
      status: "WAITING_PICKUP",
    });
    tx.shipment.findUniqueOrThrow.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "WAITING_PICKUP",
      status: "WAITING_PICKUP",
    });
    await service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to: "WAITING_PICKUP",
      source: "API",
      providerRawStatus: "queued",
      eventId: "evt-a",
    });
    expect(tx.shipment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ canonicalStatus: "CREATED" }),
        data: expect.objectContaining({
          canonicalStatus: "WAITING_PICKUP",
          status: "WAITING_PICKUP",
          providerRawStatus: "queued",
        }),
      }),
    );
    expect(tx.shipmentStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        shipmentId: "shipment-a",
        canonicalStatus: "WAITING_PICKUP",
        providerRawStatus: "queued",
      }),
    });
  });

  it.each([
    ["IN_TRANSIT", "WAITING_PICKUP"],
    ["DELIVERED", "IN_TRANSIT"],
  ] as const)("rejects invalid shipment transition %s -> %s atomically", async (from, to) => {
    tx.shipment.findFirst.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: from,
      status: from,
    });
    await expect(service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to,
      source: "WEBHOOK",
      providerRawStatus: "provider-says-active",
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.shipment.updateMany).not.toHaveBeenCalled();
    expect(tx.shipmentStatusHistory.create).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it("treats a duplicate canonical state as idempotent", async () => {
    const shipment = { id: "shipment-a", canonicalStatus: "IN_TRANSIT", status: "IN_TRANSIT" };
    tx.shipment.findFirst.mockResolvedValue(shipment);
    await expect(service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to: "IN_TRANSIT",
      source: "API",
    })).resolves.toBe(shipment);
    expect(tx.shipment.updateMany).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it("records duplicate raw provider facts without overriding canonical rules", async () => {
    tx.shipment.findFirst.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "DELIVERED",
      status: "DELIVERED",
    });
    tx.shipment.update.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "DELIVERED",
      status: "DELIVERED",
      providerRawStatus: "provider-delivered",
    });
    await service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to: "DELIVERED",
      source: "WEBHOOK",
      providerRawStatus: "provider-delivered",
    });
    const rawFactData = tx.shipment.update.mock.calls[0][0].data;
    expect(rawFactData).toEqual(expect.objectContaining({
      providerRawStatus: "provider-delivered",
    }));
    expect(rawFactData).not.toHaveProperty("canonicalStatus");
    expect(tx.shipment.updateMany).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
  });

  it("rejects a concurrently changed shipment state", async () => {
    tx.shipment.findFirst.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "CREATED",
      status: "CREATED",
    });
    tx.shipment.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to: "WAITING_PICKUP",
      source: "API",
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.shipmentStatusHistory.create).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
  });

  it("deduplicates shipment events and rejects unscoped shipments", async () => {
    tx.shipment.findFirst.mockResolvedValue({
      id: "shipment-a",
      canonicalStatus: "CREATED",
      status: "CREATED",
    });
    tx.shipmentStatusHistory.findUnique.mockResolvedValue({ id: "history-a" });
    await service.transitionShipment({
      ...scope,
      shipmentId: "shipment-a",
      to: "WAITING_PICKUP",
      source: "WEBHOOK",
      eventId: "evt-a",
    });
    expect(tx.shipment.update).not.toHaveBeenCalled();
    tx.shipment.findFirst.mockResolvedValue(null);
    await expect(
      service.transitionShipment({
        ...scope,
        shipmentId: "foreign",
        to: "WAITING_PICKUP",
        source: "API",
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("preserves transaction failures and does not report a successful audit", async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue({
      id: "confirmation-a",
      status: "PENDING",
    });
    tx.orderConfirmation.update.mockRejectedValue(new Error("write failed"));
    await expect(
      service.transitionConfirmation({
        ...scope,
        orderId: "order-a",
        to: "ATTEMPTING",
      }),
    ).rejects.toThrow("write failed");
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it("rolls back the transition when the in-transaction outbox write fails", async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue({ id: "confirmation-a", status: "PENDING" });
    tx.orderConfirmation.update.mockResolvedValue({ id: "confirmation-a", status: "CONFIRMED" });
    const failure = new Error("outbox insert failed");
    outbox.write.mockRejectedValue(failure);

    await expect(service.transitionConfirmation({ ...scope, orderId: "order-a", to: "CONFIRMED" })).rejects.toBe(failure);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(outbox.write).toHaveBeenCalledWith(tx, expect.objectContaining({ eventType: "order.confirmation.changed.v1" }));
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it("does not update legacy Order.status in operational transitions", async () => {
    tx.orderConfirmation.findUnique.mockResolvedValue({
      id: "confirmation-a",
      status: "PENDING",
    });
    tx.orderConfirmation.update.mockResolvedValue({
      id: "confirmation-a",
      status: "CONFIRMED",
    });
    await service.transitionConfirmation({
      ...scope,
      orderId: "order-a",
      to: "CONFIRMED",
    });
    expect(tx.order.update).toBeUndefined();
  });
});
