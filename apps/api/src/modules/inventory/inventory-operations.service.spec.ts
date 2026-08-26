import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { InventoryStatus, MovementType, ReturnDisposition, TransferStatus } from '@prisma/client';
import { AdjustmentReason } from './domain/enums/adjustment-reason.enum';
import { InventoryOperationsService } from './inventory-operations.service';

describe('InventoryOperationsService', () => {
  const scope = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    userId: 'user-1',
    membershipId: 'membership-1',
  };
  const baseInventory = (overrides: Record<string, unknown> = {}) => ({
    id: 'inventory-1',
    tenantId: scope.tenantId,
    warehouseId: 'warehouse-1',
    productVariantId: 'variant-1',
    onHand: 10,
    reserved: 3,
    available: 7,
    incoming: 0,
    allocated: 0,
    damaged: 2,
    returned: 1,
    transit: 0,
    minStockLevel: 2,
    reorderPoint: 3,
    maxStockLevel: null,
    status: InventoryStatus.HEALTHY,
    version: 4,
    lastMovementAt: null,
    updatedAt: new Date('2026-08-25T10:00:00Z'),
    warehouse: {
      id: 'warehouse-1', name: 'Main', code: 'MAIN', isActive: true,
      operationalStatus: 'ACTIVE', storeId: scope.storeId,
    },
    productVariant: {
      id: 'variant-1', name: 'Black / L', sku: 'SKU-1', barcode: null,
      product: { id: 'product-1', name: 'T-shirt', storeId: scope.storeId },
    },
    ...overrides,
  });

  let prisma: any;
  let audit: any;
  let service: InventoryOperationsService;

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: scope.storeId }) },
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'warehouse-1', name: 'Main', code: 'MAIN', type: 'MAIN',
          operationalStatus: 'ACTIVE', isActive: true, isDefault: true,
          updatedAt: new Date(),
        }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({
          _count: { _all: 0 },
          _sum: { onHand: null, reserved: null, available: null, damaged: null, returned: null },
        }),
      },
      productVariant: { findFirst: jest.fn().mockResolvedValue({ id: 'variant-1' }) },
      inventory: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({
          _count: { _all: 0 },
          _sum: { onHand: null, reserved: null, available: null, damaged: null, returned: null },
        }),
        groupBy: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      fulfillmentItem: { groupBy: jest.fn().mockResolvedValue([]) },
      inventoryReservation: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      inventoryMovement: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _max: { sequenceNumber: 4n } }),
        create: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      inventoryAdjustment: { create: jest.fn().mockResolvedValue({}) },
      inventoryTransfer: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prisma)),
    };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    service = new InventoryOperationsService(prisma, audit);
  });

  it('lists only the explicit tenant/store and projects canonical stock evidence', async () => {
    prisma.inventory.findMany.mockResolvedValue([baseInventory()]);
    prisma.inventory.count.mockResolvedValue(1);
    prisma.fulfillmentItem.groupBy.mockResolvedValue([{
      inventoryId: 'inventory-1',
      _sum: { pickedQuantity: 2, packedQuantity: 1, shortageQuantity: 1 },
    }]);
    prisma.inventoryReservation.groupBy.mockResolvedValue([{
      inventoryId: 'inventory-1',
      _count: { _all: 2 },
      _min: { createdAt: new Date('2026-08-24T10:00:00Z') },
    }]);

    const result = await service.list(scope, { page: 1, limit: 20 });

    expect(prisma.inventory.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: scope.tenantId,
        warehouse: expect.objectContaining({ storeId: scope.storeId }),
      }),
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: 20,
    }));
    expect(result.items[0].stock).toEqual(expect.objectContaining({
      onHand: 10,
      reserved: 3,
      available: 7,
      picked: 2,
      packed: 1,
      shortage: 1,
      damaged: 2,
      returnedInspectionPending: 1,
    }));
    expect(result.items[0].reservations.activeCount).toBe(2);
  });

  it('rejects a warehouse filter outside the scoped store', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    await expect(service.list(scope, { page: 1, limit: 20, warehouseId: 'foreign' }))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inventory.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when a persisted balance does not reconcile', async () => {
    prisma.inventory.findMany.mockResolvedValue([baseInventory({ available: 8 })]);
    prisma.inventory.count.mockResolvedValue(1);
    await expect(service.list(scope, { page: 1, limit: 20 }))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects cross-store inventory detail without leaking its existence', async () => {
    prisma.inventory.findFirst.mockResolvedValue(null);
    await expect(service.detail(scope, 'foreign-inventory')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns safe bounded movement history without cost or metadata fields', async () => {
    prisma.inventory.findFirst.mockResolvedValue(baseInventory());
    prisma.inventoryMovement.findMany.mockResolvedValue([{
      id: 'movement-1', type: MovementType.PURCHASE, quantity: 5,
      quantityBefore: 5, quantityAfter: 10, reason: 'Receipt',
      referenceType: 'PURCHASE', referenceId: 'PO-1', notes: null,
      timestamp: new Date(), actor: { user: { firstName: 'Ada', lastName: 'Ops' } },
    }]);
    prisma.inventoryMovement.count.mockResolvedValue(1);
    const result = await service.movementHistory(scope, 'inventory-1', { page: 1, limit: 20 });
    expect(result.items[0]).toEqual(expect.objectContaining({ actorName: 'Ada Ops' }));
    expect(result.items[0]).not.toHaveProperty('unitCost');
    expect(result.items[0]).not.toHaveProperty('metadata');
    expect(prisma.inventoryMovement.findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 20,
      orderBy: [{ timestamp: 'desc' }, { id: 'asc' }],
    }));
  });

  it('receives stock transactionally and writes durable movement evidence', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory());
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'inventory-1' } as any);
    const result = await service.receive(scope, {
      warehouseId: 'warehouse-1', productVariantId: 'variant-1', quantity: 5,
      reference: 'PO-42', note: 'received sealed',
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'inventory-1', version: 4 }),
      data: expect.objectContaining({ onHand: 15, available: 12 }),
    }));
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: MovementType.PURCHASE,
        quantity: 5,
        quantityBefore: 10,
        quantityAfter: 15,
        actorId: scope.membershipId,
      }),
    });
    expect(audit.logAction).toHaveBeenCalled();
    expect(result.after).toBe(15);
  });

  it.each([0, -1, 1.5])('rejects invalid receipt quantity %p', async (quantity) => {
    await expect(service.receive(scope, {
      warehouseId: 'warehouse-1', productVariantId: 'variant-1', quantity,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('retries a concurrent receipt conflict with a fresh serializable transaction', async () => {
    const conflict: any = new Error('serialization');
    conflict.code = 'P2034';
    prisma.$transaction
      .mockRejectedValueOnce(conflict)
      .mockImplementationOnce(async (callback: (tx: any) => unknown) => callback(prisma));
    prisma.inventory.findUnique.mockResolvedValue(baseInventory());
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'inventory-1' } as any);
    await service.receive(scope, {
      warehouseId: 'warehouse-1', productVariantId: 'variant-1', quantity: 2,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('records a positive adjustment and its audit model in the same transaction', async () => {
    prisma.inventory.findFirst.mockResolvedValue(baseInventory());
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'inventory-1' } as any);
    await service.adjust(scope, 'inventory-1', {
      quantityChange: 2, reason: AdjustmentReason.FOUND, note: 'shelf recount',
    });
    expect(prisma.inventoryAdjustment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ quantityChange: 2, reason: AdjustmentReason.FOUND }),
    });
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ quantity: 2, quantityBefore: 10, quantityAfter: 12 }),
    });
  });

  it('records a safe stock decrease while preserving reservations', async () => {
    prisma.inventory.findFirst.mockResolvedValue(baseInventory());
    jest.spyOn(service, 'detail').mockResolvedValue({ id: 'inventory-1' } as any);
    await service.adjust(scope, 'inventory-1', {
      quantityChange: -2, reason: AdjustmentReason.SHRINKAGE,
    });
    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ onHand: 8, available: 5 }),
    }));
  });

  it('rejects a decrease that would consume reserved stock', async () => {
    prisma.inventory.findFirst.mockResolvedValue(baseInventory());
    await expect(service.adjust(scope, 'inventory-1', {
      quantityChange: -8, reason: AdjustmentReason.SHRINKAGE,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.inventoryAdjustment.create).not.toHaveBeenCalled();
  });

  it('requires a valid adjustment reason and sign semantics', async () => {
    await expect(service.adjust(scope, 'inventory-1', {
      quantityChange: 1, reason: undefined as any,
    })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.adjust(scope, 'inventory-1', {
      quantityChange: -1, reason: AdjustmentReason.FOUND,
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('transfers available stock atomically between same-store warehouses', async () => {
    const destination = baseInventory({
      id: 'inventory-2', warehouseId: 'warehouse-2', onHand: 4, reserved: 0, available: 4, version: 2,
    });
    prisma.inventory.findUnique
      .mockResolvedValueOnce(baseInventory())
      .mockResolvedValueOnce(destination);
    await service.transfer(scope, {
      sourceWarehouseId: 'warehouse-1', destinationWarehouseId: 'warehouse-2',
      productVariantId: 'variant-1', quantity: 4, reference: 'MOVE-1',
    });
    expect(prisma.inventoryTransfer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ status: TransferStatus.COMPLETED, quantity: 4 }),
    });
    expect(prisma.inventory.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.inventoryMovement.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ type: MovementType.TRANSFER_OUT, quantity: -4 }),
        expect.objectContaining({ type: MovementType.TRANSFER_IN, quantity: 4 }),
      ]),
    });
  });

  it('rejects an insufficient-stock transfer without durable writes', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory());
    await expect(service.transfer(scope, {
      sourceWarehouseId: 'warehouse-1', destinationWarehouseId: 'warehouse-2',
      productVariantId: 'variant-1', quantity: 8,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.inventoryTransfer.create).not.toHaveBeenCalled();
  });

  it('rejects same-warehouse and cross-store transfer attempts', async () => {
    await expect(service.transfer(scope, {
      sourceWarehouseId: 'warehouse-1', destinationWarehouseId: 'warehouse-1',
      productVariantId: 'variant-1', quantity: 1,
    })).rejects.toBeInstanceOf(BadRequestException);

    prisma.warehouse.findFirst
      .mockResolvedValueOnce({ id: 'warehouse-1' })
      .mockResolvedValueOnce(null);
    await expect(service.transfer(scope, {
      sourceWarehouseId: 'warehouse-1', destinationWarehouseId: 'foreign',
      productVariantId: 'variant-1', quantity: 1,
    })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns bounded warehouse summaries with safe totals', async () => {
    prisma.warehouse.findMany.mockResolvedValue([{
      id: 'warehouse-1', name: 'Main', code: 'MAIN', type: 'MAIN',
      operationalStatus: 'ACTIVE', isActive: true, isDefault: true, updatedAt: new Date(),
    }]);
    prisma.warehouse.count.mockResolvedValue(1);
    prisma.inventory.groupBy
      .mockResolvedValueOnce([{
        warehouseId: 'warehouse-1', _count: { _all: 2 },
        _sum: { onHand: 20, reserved: 5, available: 15, damaged: 1, returned: 2 },
      }])
      .mockResolvedValueOnce([{ warehouseId: 'warehouse-1', _count: { _all: 1 } }]);
    const result = await service.listWarehouses(scope, { page: 1, limit: 50 });
    expect(result.items[0].totals).toEqual({
      inventoryItems: 2,
      onHand: 20,
      reserved: 5,
      available: 15,
      damaged: 1,
      returnedInspectionPending: 2,
      lowStockItems: 1,
    });
    expect(prisma.warehouse.findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 50,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    }));
  });

  it('loads warehouse detail totals directly without relying on a paginated list', async () => {
    prisma.inventory.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _sum: { onHand: 30, reserved: 4, available: 26, damaged: 2, returned: 1 },
    });
    prisma.inventory.count.mockResolvedValue(1);
    const result = await service.warehouseDetail(scope, 'warehouse-1');
    expect(result.totals).toEqual({
      inventoryItems: 3,
      onHand: 30,
      reserved: 4,
      available: 26,
      damaged: 2,
      returnedInspectionPending: 1,
      lowStockItems: 1,
    });
    expect(prisma.warehouse.findMany).not.toHaveBeenCalled();
  });

  it('receives returned stock into inspection inventory without making it sellable', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory());

    await service.stageReturnReceipt(
      prisma,
      scope,
      'warehouse-1',
      'return-1',
      [{ returnItemId: 'return-item-1', productVariantId: 'variant-1', quantity: 2 }],
    );

    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'inventory-1', version: 4 }),
      data: expect.objectContaining({ returned: 3 }),
    }));
    expect(prisma.inventory.updateMany.mock.calls[0][0].data).not.toHaveProperty('onHand');
    expect(prisma.inventory.updateMany.mock.calls[0][0].data).not.toHaveProperty('available');
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: MovementType.RETURN,
        quantity: 2,
        referenceId: 'return-1',
        metadata: expect.objectContaining({
          stockBucket: 'RETURNED_INSPECTION',
          onHandBefore: 10,
          onHandAfter: 10,
          availableBefore: 7,
          availableAfter: 7,
        }),
      }),
    }));
  });

  it('restocks inspected sellable returns only after leaving the returned bucket', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory({ returned: 3 }));

    await service.stageReturnInspection(
      prisma,
      scope,
      'warehouse-1',
      'return-1',
      [{
        returnItemId: 'return-item-1',
        productVariantId: 'variant-1',
        quantity: 2,
        disposition: ReturnDisposition.RESTOCK,
      }],
    );

    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ onHand: 12, available: 9, returned: 1, damaged: 2 }),
    }));
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: MovementType.RETURN,
        quantityBefore: 10,
        quantityAfter: 12,
        metadata: expect.objectContaining({ stockBucket: 'SELLABLE' }),
      }),
    }));
  });

  it('classifies damaged returns without increasing sellable stock', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory({ returned: 3 }));

    await service.stageReturnInspection(
      prisma,
      scope,
      'warehouse-1',
      'return-1',
      [{
        returnItemId: 'return-item-1',
        productVariantId: 'variant-1',
        quantity: 2,
        disposition: ReturnDisposition.DAMAGED,
      }],
    );

    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ onHand: 10, available: 7, returned: 1, damaged: 4 }),
    }));
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: MovementType.DAMAGE,
        quantityBefore: 2,
        quantityAfter: 4,
        metadata: expect.objectContaining({
          stockBucket: 'DAMAGED',
          availableBefore: 7,
          availableAfter: 7,
        }),
      }),
    }));
  });

  it('handles mixed sellable and damaged return lines deterministically', async () => {
    prisma.inventory.findUnique.mockResolvedValue(baseInventory({ returned: 4 }));

    await service.stageReturnInspection(
      prisma,
      scope,
      'warehouse-1',
      'return-1',
      [
        {
          returnItemId: 'return-item-1', productVariantId: 'variant-1', quantity: 1,
          disposition: ReturnDisposition.RESTOCK,
        },
        {
          returnItemId: 'return-item-2', productVariantId: 'variant-1', quantity: 2,
          disposition: ReturnDisposition.DAMAGED,
        },
      ],
    );

    expect(prisma.inventory.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ onHand: 11, available: 8, returned: 1, damaged: 4 }),
    }));
    expect(prisma.inventoryMovement.create).toHaveBeenCalledTimes(2);
    expect(prisma.inventoryMovement.create.mock.calls.map((call: any[]) => call[0].data.type))
      .toEqual([MovementType.RETURN, MovementType.DAMAGE]);
  });
});
