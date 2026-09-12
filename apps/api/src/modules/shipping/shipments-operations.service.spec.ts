import { FulfillmentStatus, ShipmentStatus } from '@prisma/client';
import { ShipmentsService } from './shipments.service';

describe('ShipmentsService operations list', () => {
  let prisma: any;
  let service: ShipmentsService;

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-b' }) },
      shipment: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    service = new ShipmentsService(
      prisma,
      { logAction: jest.fn() } as any,
      { emit: jest.fn() } as any,
      { transitionShipment: jest.fn() } as any,
    );
  });

  it('keeps tenant and explicit store scope with bounded deterministic pagination', async () => {
    await service.listForStore('tenant-a', 'store-b', { page: 2, limit: 25 });

    expect(prisma.shipment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-a',
        order: expect.objectContaining({
          tenantId: 'tenant-a', storeId: 'store-b', deletedAt: null,
        }),
      }),
      skip: 25,
      take: 25,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(prisma.shipment.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenantId: 'tenant-a',
        order: expect.objectContaining({ storeId: 'store-b' }),
      }),
    });
  });

  it('applies canonical status, provider, order, tracking, and date filters', async () => {
    await service.listForStore('tenant-a', 'store-a', {
      status: ShipmentStatus.IN_TRANSIT,
      provider: 'mock',
      orderReference: 'ORD-42',
      tracking: 'TRK-42',
      createdFrom: '2026-08-01T00:00:00.000Z',
      createdTo: '2026-08-31T23:59:59.999Z',
    });

    const where = prisma.shipment.findMany.mock.calls[0][0].where;
    expect(where.canonicalStatus).toBe(ShipmentStatus.IN_TRANSIT);
    expect(where.provider.is.code.equals).toBe('mock');
    expect(where.order.orderNumber.contains).toBe('ORD-42');
    expect(where.packages.some.trackingNumber.contains).toBe('TRK-42');
    expect(where.createdAt).toEqual({
      gte: new Date('2026-08-01T00:00:00.000Z'),
      lte: new Date('2026-08-31T23:59:59.999Z'),
    });
  });

  it('returns only the minimal operations projection without provider raw data', async () => {
    prisma.shipment.findMany.mockResolvedValue([{
      id: 'shipment-a',
      canonicalStatus: ShipmentStatus.WAITING_PICKUP,
      providerShipmentId: 'MOCK-REF-1',
      providerRawStatus: 'secret-provider-payload',
      createdAt: new Date('2026-08-15T08:00:00.000Z'),
      updatedAt: new Date('2026-08-15T09:00:00.000Z'),
      provider: { id: 'provider-a', code: 'MOCK', name: 'Mock' },
      warehouse: { id: 'warehouse-a', name: 'Main', code: 'WH-1' },
      packages: [{ trackingNumber: 'TRK-1', labelUrl: 'private-label' }],
      order: {
        id: 'order-a',
        orderNumber: 'ORD-1',
        customer: { phone: 'should-not-leak' },
        fulfillment: { status: FulfillmentStatus.READY },
      },
    }]);
    prisma.shipment.count.mockResolvedValue(1);

    const result = await service.listForStore('tenant-a', 'store-a', {});

    expect(result.items[0]).toEqual(expect.objectContaining({
      id: 'shipment-a',
      state: ShipmentStatus.WAITING_PICKUP,
      trackingNumber: 'TRK-1',
      providerShipmentId: 'MOCK-REF-1',
      fulfillment: { state: FulfillmentStatus.READY, readyForShipment: true },
    }));
    expect(result.items[0]).not.toHaveProperty('providerRawStatus');
    expect(result.items[0]).not.toHaveProperty('customer');
    expect(result.items[0]).not.toHaveProperty('labelUrl');
  });

  it('returns stable empty pagination without inventing shipment rows', async () => {
    await expect(service.listForStore('tenant-a', 'store-a', {})).resolves.toEqual({
      items: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
  });
});
