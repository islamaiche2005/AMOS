import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { OrderStatus, ReturnDisposition, ReturnStatus, ShipmentStatus } from '@prisma/client';
import { ReturnOperationsService } from './return-operations.service';

describe('ReturnOperationsService', () => {
  const scope = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    userId: 'user-1',
    membershipId: 'membership-1',
  };
  const line = { id: 'return-item-1', orderItemId: 'order-item-1', variantId: 'variant-1', quantity: 2, disposition: null };

  let tx: any;
  let prisma: any;
  let inventory: any;
  let outbox: any;
  let audit: any;
  let service: ReturnOperationsService;

  const returned = (status: ReturnStatus, overrides: Record<string, unknown> = {}) => ({
    id: 'return-1',
    status,
    warehouseId: status === ReturnStatus.REQUESTED || status === ReturnStatus.IN_TRANSIT ? null : 'warehouse-1',
    items: [{ ...line }],
    ...overrides,
  });

  beforeEach(() => {
    tx = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: scope.storeId }) },
      warehouse: { findFirst: jest.fn().mockResolvedValue({ id: 'warehouse-1' }) },
      order: { findFirst: jest.fn() },
      orderReturn: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'return-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      orderReturnItem: {
        groupBy: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      outboxEvent: { findMany: jest.fn().mockResolvedValue([]) },
      inventoryMovement: { findMany: jest.fn().mockResolvedValue([]) },
    };
    prisma = {
      ...tx,
      $transaction: jest.fn(async (callback: (client: any) => unknown) => callback(tx)),
    };
    inventory = {
      stageReturnReceipt: jest.fn().mockResolvedValue([{ movementId: 'movement-1' }]),
      stageReturnInspection: jest.fn().mockResolvedValue([{ movementId: 'movement-2' }]),
    };
    outbox = {
      build: jest.fn((event) => ({ eventId: 'event-1', occurredAt: new Date().toISOString(), ...event })),
      write: jest.fn().mockResolvedValue({}),
    };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    service = new ReturnOperationsService(prisma, inventory, outbox, audit);
  });

  it('lists a bounded deterministic tenant/store queue without first-store fallback', async () => {
    const result = await service.list(scope, { page: 2, limit: 20 });

    expect(prisma.orderReturn.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: scope.tenantId, storeId: scope.storeId }),
      skip: 20,
      take: 20,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(result.meta).toEqual({ total: 0, page: 2, limit: 20, totalPages: 0 });
  });

  it('creates an eligible partial return from exact order-item evidence', async () => {
    tx.order.findFirst.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.DELIVERED,
      items: [{ id: 'order-item-1', quantity: 3, productVariantId: 'variant-1' }],
      shipments: [{ id: 'shipment-1', canonicalStatus: ShipmentStatus.DELIVERED }],
    });
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);

    await service.create(scope, {
      orderId: 'order-1',
      shipmentId: 'shipment-1',
      reason: 'Wrong size',
      items: [{ orderItemId: 'order-item-1', quantity: 2 }],
    });

    expect(tx.orderReturn.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        orderId: 'order-1',
        items: { create: [{ orderItemId: 'order-item-1', variantId: 'variant-1', quantity: 2 }] },
      }),
    }));
    expect(outbox.write).toHaveBeenCalled();
  });

  it('rejects an order outside tenant/store scope', async () => {
    tx.order.findFirst.mockResolvedValue(null);
    await expect(service.create(scope, {
      orderId: 'foreign-order', reason: 'Return', items: [{ orderItemId: 'order-item-1', quantity: 1 }],
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.orderReturn.create).not.toHaveBeenCalled();
  });

  it('rejects unrelated or non-returnable shipment evidence', async () => {
    tx.order.findFirst.mockResolvedValue({
      id: 'order-1', status: OrderStatus.CONFIRMED,
      items: [{ id: 'order-item-1', quantity: 1, productVariantId: 'variant-1' }],
      shipments: [{ id: 'shipment-1', canonicalStatus: ShipmentStatus.CREATED }],
    });
    await expect(service.create(scope, {
      orderId: 'order-1', shipmentId: 'shipment-1', reason: 'Return',
      items: [{ orderItemId: 'order-item-1', quantity: 1 }],
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects quantity beyond remaining returnable units', async () => {
    tx.order.findFirst.mockResolvedValue({
      id: 'order-1', status: OrderStatus.DELIVERED,
      items: [{ id: 'order-item-1', quantity: 3, productVariantId: 'variant-1' }], shipments: [],
    });
    tx.orderReturnItem.groupBy.mockResolvedValue([{ orderItemId: 'order-item-1', _sum: { quantity: 2 } }]);
    await expect(service.create(scope, {
      orderId: 'order-1', reason: 'Return', items: [{ orderItemId: 'order-item-1', quantity: 2 }],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.orderReturn.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate item input before persistence', async () => {
    await expect(service.create(scope, {
      orderId: 'order-1', reason: 'Return',
      items: [
        { orderItemId: 'order-item-1', quantity: 1 },
        { orderItemId: 'order-item-1', quantity: 1 },
      ],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('receives a full case into the non-sellable return boundary', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.IN_TRANSIT));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    const result = await service.receive(scope, 'return-1', {
      warehouseId: 'warehouse-1', items: [{ returnItemId: line.id, quantity: 2 }],
    });
    expect(inventory.stageReturnReceipt).toHaveBeenCalledWith(
      tx, scope, 'warehouse-1', 'return-1',
      [{ returnItemId: line.id, productVariantId: 'variant-1', quantity: 2 }],
    );
    expect(inventory.stageReturnInspection).not.toHaveBeenCalled();
    expect(tx.orderReturn.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: ReturnStatus.RECEIVED, warehouseId: 'warehouse-1' }),
    }));
    expect(result.idempotent).toBe(false);
  });

  it('rejects a receipt that does not reconcile exact case quantities', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.IN_TRANSIT));
    await expect(service.receive(scope, 'return-1', {
      warehouseId: 'warehouse-1', items: [{ returnItemId: line.id, quantity: 1 }],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(inventory.stageReturnReceipt).not.toHaveBeenCalled();
  });

  it('rejects an invalid canonical transition without inventory or outbox writes', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.REQUESTED));
    await expect(service.receive(scope, 'return-1', {
      warehouseId: 'warehouse-1', items: [{ returnItemId: line.id, quantity: 2 }],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.orderReturn.updateMany).not.toHaveBeenCalled();
    expect(inventory.stageReturnReceipt).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
  });

  it('makes duplicate receipt idempotent without crediting inventory twice', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.RECEIVED));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    const result = await service.receive(scope, 'return-1', {
      warehouseId: 'warehouse-1', items: [{ returnItemId: line.id, quantity: 2 }],
    });
    expect(result.idempotent).toBe(true);
    expect(inventory.stageReturnReceipt).not.toHaveBeenCalled();
    expect(outbox.write).not.toHaveBeenCalled();
  });

  it('rejects a duplicate receipt into another warehouse', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.RECEIVED));
    await expect(service.receive(scope, 'return-1', {
      warehouseId: 'warehouse-2', items: [{ returnItemId: line.id, quantity: 2 }],
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('applies a sellable inspection through the inventory boundary', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.RECEIVED));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    await service.inspect(scope, 'return-1', {
      items: [{ returnItemId: line.id, disposition: ReturnDisposition.RESTOCK }],
    });
    expect(inventory.stageReturnInspection).toHaveBeenCalledWith(
      tx, scope, 'warehouse-1', 'return-1',
      [{ returnItemId: line.id, productVariantId: 'variant-1', quantity: 2, disposition: 'RESTOCK' }],
    );
    expect(tx.orderReturnItem.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { disposition: ReturnDisposition.RESTOCK },
    }));
  });

  it('keeps damaged inspection distinct from sellable disposition', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.RECEIVED));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    await service.inspect(scope, 'return-1', {
      items: [{ returnItemId: line.id, disposition: ReturnDisposition.DAMAGED }],
    });
    expect(inventory.stageReturnInspection.mock.calls[0][4][0].disposition).toBe('DAMAGED');
  });

  it('supports mixed disposition across exact return lines', async () => {
    const second = { id: 'return-item-2', orderItemId: 'order-item-2', variantId: 'variant-2', quantity: 1, disposition: null };
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.RECEIVED, { items: [line, second] }));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    await service.inspect(scope, 'return-1', {
      items: [
        { returnItemId: line.id, disposition: ReturnDisposition.RESTOCK },
        { returnItemId: second.id, disposition: ReturnDisposition.DAMAGED },
      ],
    });
    expect(inventory.stageReturnInspection.mock.calls[0][4]).toEqual(expect.arrayContaining([
      expect.objectContaining({ returnItemId: line.id, disposition: 'RESTOCK' }),
      expect.objectContaining({ returnItemId: second.id, disposition: 'DAMAGED' }),
    ]));
  });

  it('makes an identical repeated inspection idempotent', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.INSPECTED, {
      items: [{ ...line, disposition: ReturnDisposition.RESTOCK }],
    }));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    const result = await service.inspect(scope, 'return-1', {
      items: [{ returnItemId: line.id, disposition: ReturnDisposition.RESTOCK }],
    });
    expect(result.idempotent).toBe(true);
    expect(inventory.stageReturnInspection).not.toHaveBeenCalled();
  });

  it('rejects an inconsistent repeated inspection', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.INSPECTED, {
      items: [{ ...line, disposition: ReturnDisposition.RESTOCK }],
    }));
    await expect(service.inspect(scope, 'return-1', {
      items: [{ returnItemId: line.id, disposition: ReturnDisposition.DAMAGED }],
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unsupported quarantine disposition rather than inventing a stock bucket', async () => {
    await expect(service.inspect(scope, 'return-1', {
      items: [{ returnItemId: line.id, disposition: ReturnDisposition.QUARANTINE }],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('retries a serialization conflict and emits one committed transition', async () => {
    const conflict: any = new Error('serialization');
    conflict.code = 'P2034';
    prisma.$transaction
      .mockRejectedValueOnce(conflict)
      .mockImplementationOnce(async (callback: (client: any) => unknown) => callback(tx));
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.REQUESTED));
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'return-1' } as any);
    await service.markInTransit(scope, 'return-1', {});
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(outbox.write).toHaveBeenCalledTimes(1);
  });

  it('propagates durable event failure before reporting transition success or audit', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(returned(ReturnStatus.REQUESTED));
    outbox.write.mockRejectedValue(new Error('outbox unavailable'));

    await expect(service.markInTransit(scope, 'return-1', {}))
      .rejects.toThrow('outbox unavailable');
    expect(tx.orderReturn.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: ReturnStatus.IN_TRANSIT },
    }));
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it('fails closed for a return outside tenant/store scope', async () => {
    tx.orderReturn.findFirst.mockResolvedValue(null);
    await expect(service.receive(scope, 'foreign-return', {
      warehouseId: 'warehouse-1', items: [{ returnItemId: line.id, quantity: 2 }],
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(inventory.stageReturnReceipt).not.toHaveBeenCalled();
  });
});
