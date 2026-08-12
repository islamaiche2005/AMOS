import { NotFoundException } from '@nestjs/common';
import { FinanceMvpService } from './finance-mvp.service';

describe('FinanceMvpService tenant isolation', () => {
  let tx: any;
  let prisma: any;
  let service: FinanceMvpService;

  beforeEach(() => {
    tx = {
      orderFinancial: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      order: { findUnique: jest.fn() },
      orderFinancial: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        upsert: jest.fn(),
      },
    };
    service = new FinanceMvpService(prisma);
  });

  it('updates advertising cost only through the authenticated tenant order relation', async () => {
    tx.orderFinancial.findFirst
      .mockResolvedValueOnce({ id: 'finance-a', orderId: 'order-a', netProfit: 100, advertisingCost: 10 })
      .mockResolvedValueOnce({ id: 'finance-a', orderId: 'order-a', netProfit: 90, advertisingCost: 20 });
    tx.orderFinancial.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      service.updateAdvertisingCost('tenant-a', 'order-a', 20),
    ).resolves.toMatchObject({ advertisingCost: 20, netProfit: 90 });
    const scopedWhere = { id: 'finance-a', orderId: 'order-a', order: { tenantId: 'tenant-a' } };
    expect(tx.orderFinancial.updateMany).toHaveBeenCalledWith({
      where: scopedWhere,
      data: { advertisingCost: 20, netProfit: 90 },
    });
    expect(tx.orderFinancial.findFirst).toHaveBeenLastCalledWith({ where: scopedWhere });
  });

  it('does not reveal or mutate an advertising-cost record outside the tenant', async () => {
    tx.orderFinancial.findFirst.mockResolvedValue(null);
    await expect(
      service.updateAdvertisingCost('tenant-a', 'known-order-b', 20),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.orderFinancial.findFirst).toHaveBeenCalledWith({
      where: { orderId: 'known-order-b', order: { tenantId: 'tenant-a' } },
    });
    expect(tx.orderFinancial.updateMany).not.toHaveBeenCalled();
  });

  it('fails safely if scoped ownership changes before the update completes', async () => {
    tx.orderFinancial.findFirst.mockResolvedValue({
      id: 'finance-a', orderId: 'order-a', netProfit: 100, advertisingCost: 10,
    });
    tx.orderFinancial.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.updateAdvertisingCost('tenant-a', 'order-a', 20),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('scopes finance reads through the owning order tenant', async () => {
    prisma.orderFinancial.findMany.mockResolvedValue([]);
    await service.getSummary('tenant-a');
    expect(prisma.orderFinancial.findMany).toHaveBeenCalledWith({
      where: { order: { tenantId: 'tenant-a' } },
      include: { order: true },
    });
  });

  it('creates finance data only after resolving the order in tenant scope', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-a',
      items: [],
      store: { id: 'store-a', settings: {} },
      shippingCost: 10,
      total: 100,
    });
    prisma.orderFinancial.findFirst.mockResolvedValue(null);
    prisma.orderFinancial.upsert.mockResolvedValue({ id: 'finance-a' });

    await service.processOrderFinance('tenant-a', 'order-a', 'DELIVERED');
    expect(prisma.order.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'order-a', tenantId: 'tenant-a' } }),
    );
    expect(prisma.orderFinancial.findFirst).toHaveBeenCalledWith({
      where: { orderId: 'order-a', order: { tenantId: 'tenant-a' } },
    });
    expect(prisma.orderFinancial.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { orderId: 'order-a' },
        create: expect.objectContaining({ orderId: 'order-a' }),
      }),
    );
  });
});
