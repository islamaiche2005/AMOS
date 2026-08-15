import {
  ConfirmationStatus,
  FulfillmentStatus,
  OrderStatus,
  Prisma,
  ShipmentStatus,
} from '@prisma/client';
import { DashboardService } from './dashboard.service';

describe('DashboardService store operational overview', () => {
  it('returns canonical store-scoped metrics and bounded latest orders', async () => {
    const prisma: any = {
      order: {
        count: jest.fn()
          .mockResolvedValueOnce(12)
          .mockResolvedValueOnce(3)
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(5),
        findMany: jest.fn().mockResolvedValue([{
          id: 'order-a', orderNumber: 'ORD-1', status: OrderStatus.PENDING,
          total: new Prisma.Decimal(2500), currency: 'DZD', createdAt: new Date('2026-08-15'),
          address: { customerName: 'Amina' },
          confirmation: { status: ConfirmationStatus.PENDING },
          fulfillment: null,
        }]),
      },
      orderConfirmation: { count: jest.fn().mockResolvedValue(6) },
      orderFulfillment: { count: jest.fn().mockResolvedValue(2) },
      shipment: { count: jest.fn().mockResolvedValueOnce(7).mockResolvedValueOnce(3) },
      fulfillmentItem: { count: jest.fn().mockResolvedValue(1) },
    };
    const service = new DashboardService(prisma);

    const result = await service.getStoreOperationalOverview('tenant-a', 'store-b');

    expect(result.metrics).toEqual({
      totalOrders: 12,
      ordersToday: 3,
      awaitingConfirmation: 4,
      confirmed: 6,
      fulfillmentPending: 5,
      fulfillmentReady: 2,
      shipmentsCreated: 7,
      delivered: 3,
      shortageItems: 1,
    });
    expect(result.latestOrders[0]).toMatchObject({
      reference: 'ORD-1', total: 2500, confirmationState: ConfirmationStatus.PENDING,
    });
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-a', storeId: 'store-b', deletedAt: null },
      take: 10,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(prisma.orderFulfillment.count).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-a',
        storeId: 'store-b',
        status: FulfillmentStatus.READY,
        order: { tenantId: 'tenant-a', storeId: 'store-b', deletedAt: null },
      },
    });
    expect(prisma.shipment.count).toHaveBeenLastCalledWith({
      where: {
        tenantId: 'tenant-a',
        canonicalStatus: ShipmentStatus.DELIVERED,
        order: { storeId: 'store-b', deletedAt: null },
      },
    });
    expect(prisma.fulfillmentItem.count).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-a',
        storeId: 'store-b',
        shortageQuantity: { gt: 0 },
        fulfillment: {
          order: { tenantId: 'tenant-a', storeId: 'store-b', deletedAt: null },
        },
      },
    });
  });
});
