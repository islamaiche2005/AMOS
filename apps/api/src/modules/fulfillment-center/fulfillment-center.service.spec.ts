import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfirmationStatus,
  DeliveryType,
  FulfillmentStatus,
  InventoryReferenceType,
  ReservationStatus,
} from '@prisma/client';
import { FulfillmentCenterService } from './fulfillment-center.service';

describe('FulfillmentCenterService', () => {
  const scope = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    userId: 'user-1',
    membershipId: 'membership-1',
  };

  const orderItem = (overrides: Record<string, unknown> = {}) => ({
    id: 'order-item-1',
    orderId: 'order-1',
    productId: 'product-1',
    productVariantId: 'variant-1',
    productName: 'Safe Product',
    variantName: 'Default',
    sku: 'SKU-1',
    quantity: 2,
    ...overrides,
  });

  const reservation = (overrides: Record<string, unknown> = {}) => ({
    id: 'reservation-1',
    tenantId: 'tenant-1',
    inventoryId: 'inventory-1',
    quantity: 2,
    referenceType: InventoryReferenceType.ORDER,
    referenceId: 'order-item-1',
    status: ReservationStatus.CREATED,
    expiresAt: null,
    ...overrides,
  });

  const inventory = (overrides: Record<string, unknown> = {}) => ({
    id: 'inventory-1',
    tenantId: 'tenant-1',
    warehouseId: 'warehouse-1',
    productVariantId: 'variant-1',
    onHand: 10,
    reserved: 2,
    available: 8,
    ...overrides,
  });

  const fulfillmentItem = (overrides: Record<string, unknown> = {}) => ({
    id: 'fulfillment-item-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    fulfillmentId: 'fulfillment-1',
    orderItemId: 'order-item-1',
    inventoryId: 'inventory-1',
    inventoryReservationId: 'reservation-1',
    pickedQuantity: 0,
    packedQuantity: 0,
    shortageQuantity: 0,
    shortageReason: null,
    operationalNote: null,
    pickedAt: null,
    packedAt: null,
    shortageReportedAt: null,
    createdAt: new Date('2026-08-13T10:00:00Z'),
    updatedAt: new Date('2026-08-13T10:00:00Z'),
    orderItem: orderItem(),
    inventory: inventory(),
    inventoryReservation: reservation(),
    ...overrides,
  });

  const writeFulfillment = (overrides: Record<string, unknown> = {}) => ({
    id: 'fulfillment-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    orderId: 'order-1',
    warehouseId: 'warehouse-1',
    status: FulfillmentStatus.PICKING,
    reservedAt: new Date('2026-08-13T09:00:00Z'),
    pickedAt: null,
    packedAt: null,
    readyAt: null,
    releasedAt: null,
    updatedAt: new Date('2026-08-13T10:00:00Z'),
    warehouse: {
      id: 'warehouse-1',
      tenantId: 'tenant-1',
      storeId: 'store-1',
      name: 'Main',
      code: 'MAIN',
      isActive: true,
      deletedAt: null,
    },
    order: {
      id: 'order-1',
      tenantId: 'tenant-1',
      storeId: 'store-1',
      warehouseId: 'warehouse-1',
      deletedAt: null,
      items: [orderItem()],
    },
    items: [fulfillmentItem()],
    ...overrides,
  });

  const readOrder = (overrides: Record<string, unknown> = {}) => {
    const fulfillment = writeFulfillment();
    return {
      id: 'order-1',
      tenantId: 'tenant-1',
      storeId: 'store-1',
      orderNumber: 'ORD-1',
      createdAt: new Date('2026-08-13T08:00:00Z'),
      deliveryType: DeliveryType.HOME,
      confirmation: { status: ConfirmationStatus.CONFIRMED },
      address: { wilayaId: 'wilaya-16', communeId: 'commune-1' },
      warehouse: { id: 'warehouse-1', name: 'Main', code: 'MAIN' },
      items: [orderItem()],
      fulfillment,
      ...overrides,
    };
  };

  let tx: any;
  let prisma: any;
  let transitions: any;
  let shipments: any;
  let audit: any;
  let service: FulfillmentCenterService;

  beforeEach(() => {
    tx = {
      order: { findFirst: jest.fn() },
      warehouse: { findFirst: jest.fn() },
      orderFulfillment: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      fulfillmentItem: {
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      inventory: { findFirst: jest.fn() },
      inventoryReservation: { findMany: jest.fn() },
    };
    prisma = {
      $transaction: jest.fn(async (callback: (client: any) => unknown) => callback(tx)),
      order: {
        findMany: jest.fn().mockResolvedValue([readOrder()]),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue(readOrder()),
      },
      warehouse: { findFirst: jest.fn() },
      orderFulfillment: { findFirst: jest.fn().mockResolvedValue(writeFulfillment()) },
      shipment: { findFirst: jest.fn() },
    };
    transitions = {
      transitionFulfillment: jest.fn().mockResolvedValue({
        id: 'fulfillment-1',
        status: FulfillmentStatus.READY,
      }),
    };
    shipments = {
      handoff: jest.fn().mockResolvedValue({
        id: 'shipment-1',
        status: 'WAITING_PICKUP',
      }),
    };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    service = new FulfillmentCenterService(
      prisma,
      transitions,
      shipments,
      audit,
    );

    tx.orderFulfillment.findFirst.mockResolvedValue(writeFulfillment());
    tx.fulfillmentItem.update.mockImplementation(({ data }: any) => ({
      ...fulfillmentItem(),
      ...data,
    }));
  });

  describe('queue and detail', () => {
    it('lists only the explicit tenant/store with bounded deterministic pagination', async () => {
      const result = await service.list(scope, { page: 2, limit: 25 });
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            storeId: 'store-1',
            deletedAt: null,
          }),
          skip: 25,
          take: 25,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
      );
      expect(result.meta).toEqual({ total: 1, page: 2, limit: 25, totalPages: 1 });
    });

    it('validates warehouse filters inside the tenant/store scope', async () => {
      prisma.warehouse.findFirst.mockResolvedValue({ id: 'warehouse-1' });
      await service.list(scope, { warehouseId: 'warehouse-1' });
      expect(prisma.warehouse.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'warehouse-1',
          tenantId: 'tenant-1',
          storeId: 'store-1',
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
      expect(prisma.order.findMany.mock.calls[0][0].where.warehouseId).toBe('warehouse-1');
    });

    it('rejects cross-store warehouse filters before querying orders', async () => {
      prisma.warehouse.findFirst.mockResolvedValue(null);
      await expect(service.list(scope, { warehouseId: 'foreign' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.order.findMany).not.toHaveBeenCalled();
    });

    it('builds shortage and READY filters without unbounded reads', async () => {
      await service.list(scope, { shortage: true, ready: false, limit: 100 });
      const call = prisma.order.findMany.mock.calls[0][0];
      expect(call.take).toBe(100);
      expect(call.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ fulfillment: expect.any(Object) }),
          expect.objectContaining({ OR: expect.any(Array) }),
        ]),
      );
    });

    it('returns an operational read model without customer PII or metadata', async () => {
      const result = await service.detail(scope, 'order-1');
      expect(result.order).toMatchObject({
        orderId: 'order-1',
        reference: 'ORD-1',
        confirmationState: ConfirmationStatus.CONFIRMED,
      });
      expect(result.items[0]).toMatchObject({
        orderedQuantity: 2,
        reservedQuantity: 2,
        pickedQuantity: 0,
      });
      expect(result).not.toHaveProperty('customer');
      expect(result).not.toHaveProperty('metadata');
      expect(result.delivery).not.toHaveProperty('address');
    });

    it('uses one scoped query for tenant/store/order ID isolation', async () => {
      prisma.order.findFirst.mockResolvedValue(null);
      await expect(service.detail(scope, 'foreign-order')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'foreign-order',
            tenantId: 'tenant-1',
            storeId: 'store-1',
            deletedAt: null,
          },
        }),
      );
    });
  });

  describe('initialization', () => {
    const initializationOrder = () => ({
      id: 'order-1',
      tenantId: 'tenant-1',
      storeId: 'store-1',
      warehouseId: 'warehouse-1',
      confirmation: { status: ConfirmationStatus.CONFIRMED },
      items: [orderItem()],
      fulfillment: null,
    });

    beforeEach(() => {
      tx.order.findFirst.mockResolvedValue(initializationOrder());
      tx.warehouse.findFirst.mockResolvedValue({ id: 'warehouse-1' });
      tx.orderFulfillment.create.mockResolvedValue({
        id: 'fulfillment-1',
        tenantId: 'tenant-1',
        storeId: 'store-1',
        orderId: 'order-1',
        warehouseId: 'warehouse-1',
        status: FulfillmentStatus.UNALLOCATED,
      });
      tx.fulfillmentItem.findMany.mockResolvedValue([]);
      tx.inventory.findFirst.mockResolvedValue(inventory());
      tx.inventoryReservation.findMany.mockResolvedValue([reservation()]);
      tx.fulfillmentItem.create.mockResolvedValue(fulfillmentItem());
    });

    it('initializes only with exact scoped inventory and attributable reservation evidence', async () => {
      await service.initialize(scope, 'order-1');
      expect(tx.inventory.findFirst).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          warehouseId: 'warehouse-1',
          productVariantId: 'variant-1',
        },
      });
      expect(tx.inventoryReservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            inventoryId: 'inventory-1',
            referenceType: InventoryReferenceType.ORDER,
            referenceId: { in: ['order-item-1', 'order-1'] },
            status: ReservationStatus.CREATED,
          }),
        }),
      );
      expect(tx.fulfillmentItem.create).toHaveBeenCalledWith({
        data: {
          tenantId: 'tenant-1',
          storeId: 'store-1',
          fulfillmentId: 'fulfillment-1',
          orderItemId: 'order-item-1',
          inventoryId: 'inventory-1',
          inventoryReservationId: 'reservation-1',
        },
      });
    });

    it('fails closed when attributable reservation evidence is missing', async () => {
      tx.inventoryReservation.findMany.mockResolvedValue([]);
      await expect(service.initialize(scope, 'order-1')).rejects.toThrow(
        'Missing attributable reservation evidence',
      );
      expect(tx.fulfillmentItem.create).not.toHaveBeenCalled();
    });

    it('rejects inventory outside the assigned tenant/store warehouse path', async () => {
      tx.inventory.findFirst.mockResolvedValue(null);
      await expect(service.initialize(scope, 'order-1')).rejects.toThrow(
        'No scoped inventory evidence',
      );
      expect(tx.fulfillmentItem.create).not.toHaveBeenCalled();
    });

    it('is idempotent when the same safely attributed item is already initialized', async () => {
      const currentFulfillment = writeFulfillment();
      tx.order.findFirst.mockResolvedValue({
        ...initializationOrder(),
        fulfillment: currentFulfillment,
      });
      tx.fulfillmentItem.findMany.mockResolvedValue([fulfillmentItem()]);
      await service.initialize(scope, 'order-1');
      expect(tx.fulfillmentItem.create).not.toHaveBeenCalled();
      expect(tx.inventory.findFirst).not.toHaveBeenCalled();
      expect(audit.logAction).not.toHaveBeenCalledWith(
        expect.objectContaining({ action: 'fulfillment.initialize' }),
      );
    });

    it('rejects ambiguous order-level reservation evidence instead of guessing', async () => {
      tx.inventoryReservation.findMany.mockResolvedValue([
        reservation({ id: 'r-1', referenceId: 'order-1' }),
        reservation({ id: 'r-2', referenceId: 'order-1' }),
      ]);
      await expect(service.initialize(scope, 'order-1')).rejects.toThrow(
        'Missing attributable reservation evidence',
      );
    });

    it('rejects unconfirmed operational work without creating state', async () => {
      tx.order.findFirst.mockResolvedValue({
        ...initializationOrder(),
        confirmation: { status: ConfirmationStatus.PENDING },
      });
      await expect(service.initialize(scope, 'order-1')).rejects.toThrow(
        'Only canonically confirmed',
      );
      expect(tx.orderFulfillment.create).not.toHaveBeenCalled();
    });
  });

  describe('absolute pick and pack operations', () => {
    it('records an absolute picked quantity transactionally without mutating inventory', async () => {
      await service.pick(scope, 'order-1', {
        items: [{ orderItemId: 'order-item-1', quantity: 2 }],
      });
      expect(tx.fulfillmentItem.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-item-1' },
        data: { pickedQuantity: 2, pickedAt: expect.any(Date) },
      });
      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: 'Serializable' },
      );
      expect(tx.inventory).not.toHaveProperty('update');
      expect(audit.logAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'fulfillment.pick' }),
      );
    });

    it('rejects over-pick beyond the ordered quantity', async () => {
      await expect(
        service.pick(scope, 'order-1', {
          items: [{ orderItemId: 'order-item-1', quantity: 3 }],
        }),
      ).rejects.toThrow('Picked quantity exceeds');
      expect(tx.fulfillmentItem.update).not.toHaveBeenCalled();
    });

    it('rejects pick beyond attributable reservation quantity', async () => {
      const item = fulfillmentItem({
        inventoryReservation: reservation({ quantity: 1 }),
      });
      tx.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ items: [item] }),
      );
      await expect(
        service.pick(scope, 'order-1', {
          items: [{ orderItemId: 'order-item-1', quantity: 2 }],
        }),
      ).rejects.toThrow('Reservation evidence is missing or inconsistent');
    });

    it('rejects negative pick quantities at the service boundary', async () => {
      await expect(
        service.pick(scope, 'order-1', {
          items: [{ orderItemId: 'order-item-1', quantity: -1 }],
        }),
      ).rejects.toThrow('non-negative integers');
    });

    it('rejects a cross-order item ID', async () => {
      await expect(
        service.pick(scope, 'order-1', {
          items: [{ orderItemId: 'foreign-item', quantity: 1 }],
        }),
      ).rejects.toThrow('not part of this fulfillment');
    });

    it('records an absolute packed quantity no greater than picked', async () => {
      const item = fulfillmentItem({ pickedQuantity: 2 });
      tx.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ items: [item] }),
      );
      await service.pack(scope, 'order-1', {
        items: [{ orderItemId: 'order-item-1', quantity: 2 }],
      });
      expect(tx.fulfillmentItem.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-item-1' },
        data: { packedQuantity: 2, packedAt: expect.any(Date) },
      });
    });

    it('rejects over-pack and pack-before-pick', async () => {
      await expect(
        service.pack(scope, 'order-1', {
          items: [{ orderItemId: 'order-item-1', quantity: 1 }],
        }),
      ).rejects.toThrow('cannot exceed picked');
      expect(tx.fulfillmentItem.update).not.toHaveBeenCalled();
    });

    it('rejects negative packed quantity', async () => {
      await expect(
        service.pack(scope, 'order-1', {
          items: [{ orderItemId: 'order-item-1', quantity: -1 }],
        }),
      ).rejects.toThrow('non-negative integers');
    });
  });

  describe('shortage and READY safety', () => {
    it('records a bounded item shortage without changing inventory or confirmation', async () => {
      await service.reportShortage(scope, 'order-1', {
        orderItemId: 'order-item-1',
        shortageQuantity: 1,
        shortageReason: 'Bin count short',
      });
      expect(tx.fulfillmentItem.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-item-1' },
        data: {
          shortageQuantity: 1,
          shortageReason: 'Bin count short',
          shortageReportedAt: expect.any(Date),
        },
      });
      expect(tx.inventory).not.toHaveProperty('update');
      expect(tx.order).not.toHaveProperty('update');
    });

    it('rejects shortage beyond ordered quantity', async () => {
      await expect(
        service.reportShortage(scope, 'order-1', {
          orderItemId: 'order-item-1',
          shortageQuantity: 3,
          shortageReason: 'Short',
        }),
      ).rejects.toThrow('exceeds ordered');
    });

    it('clears shortage with an absolute zero and server timestamp removal', async () => {
      const item = fulfillmentItem({
        shortageQuantity: 1,
        shortageReason: 'Short',
        shortageReportedAt: new Date(),
      });
      tx.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ items: [item] }),
      );
      await service.reportShortage(scope, 'order-1', {
        orderItemId: 'order-item-1',
        shortageQuantity: 0,
      });
      expect(tx.fulfillmentItem.update).toHaveBeenCalledWith({
        where: { id: 'fulfillment-item-1' },
        data: {
          shortageQuantity: 0,
          shortageReason: null,
          shortageReportedAt: null,
        },
      });
    });

    it('blocks READY while any active shortage exists', async () => {
      const item = fulfillmentItem({
        pickedQuantity: 1,
        packedQuantity: 1,
        shortageQuantity: 1,
        shortageReason: 'Short',
      });
      prisma.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ status: FulfillmentStatus.PACKED, items: [item] }),
      );
      await expect(
        service.transition(scope, 'order-1', { to: FulfillmentStatus.READY }),
      ).rejects.toThrow('Active shortages block READY');
      expect(transitions.transitionFulfillment).not.toHaveBeenCalled();
    });

    it('blocks READY when an item is not fully packed', async () => {
      const item = fulfillmentItem({ pickedQuantity: 2, packedQuantity: 1 });
      prisma.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ status: FulfillmentStatus.PACKED, items: [item] }),
      );
      await expect(
        service.transition(scope, 'order-1', { to: FulfillmentStatus.READY }),
      ).rejects.toThrow('fully picked and packed');
    });

    it('delegates a valid READY transition to the canonical transition service only', async () => {
      const item = fulfillmentItem({ pickedQuantity: 2, packedQuantity: 2 });
      prisma.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ status: FulfillmentStatus.PACKED, items: [item] }),
      );
      await service.transition(scope, 'order-1', { to: FulfillmentStatus.READY });
      expect(transitions.transitionFulfillment).toHaveBeenCalledWith({
        tenantId: 'tenant-1',
        storeId: 'store-1',
        actorId: 'user-1',
        orderId: 'order-1',
        to: FulfillmentStatus.READY,
        warehouseId: 'warehouse-1',
      });
      expect(prisma.orderFulfillment).not.toHaveProperty('update');
    });

    it('propagates invalid canonical transition rejection without a direct status write', async () => {
      transitions.transitionFulfillment.mockRejectedValue(
        new BadRequestException('Invalid fulfillment transition'),
      );
      await expect(
        service.transition(scope, 'order-1', { to: FulfillmentStatus.RESERVED }),
      ).rejects.toThrow('Invalid fulfillment transition');
      expect(prisma.orderFulfillment).not.toHaveProperty('update');
    });
  });

  describe('shipment handoff and warehouse isolation', () => {
    it('rejects shipment handoff before canonical READY', async () => {
      await expect(service.createShipment(scope, 'order-1', 'account-1')).rejects.toThrow(
        'Only READY fulfillment',
      );
      expect(shipments.handoff).not.toHaveBeenCalled();
    });

    it('hands a fully packed READY fulfillment to provider-neutral shipment creation', async () => {
      const item = fulfillmentItem({ pickedQuantity: 2, packedQuantity: 2 });
      prisma.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({ status: FulfillmentStatus.READY, items: [item] }),
      );
      await expect(service.createShipment(scope, 'order-1', 'account-1')).resolves.toMatchObject({
        id: 'shipment-1',
      });
      expect(shipments.handoff).toHaveBeenCalledWith(
        { tenantId: 'tenant-1', storeId: 'store-1', actorId: 'user-1' },
        'order-1',
        'account-1',
      );
      expect(audit.logAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'fulfillment.shipment_handoff' }),
      );
    });

    it('rejects fulfillment warehouse mismatch before any operation', async () => {
      prisma.orderFulfillment.findFirst.mockResolvedValue(
        writeFulfillment({
          warehouseId: 'warehouse-2',
          warehouse: {
            id: 'warehouse-2',
            tenantId: 'tenant-1',
            storeId: 'store-2',
            isActive: true,
            deletedAt: null,
          },
        }),
      );
      await expect(service.createShipment(scope, 'order-1', 'account-1')).rejects.toThrow(
        'warehouse scope is invalid',
      );
      expect(shipments.handoff).not.toHaveBeenCalled();
    });
  });
});
