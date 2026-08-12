import { MarketingService } from '../../marketing/marketing.service';
import { ProfitEngineService } from './profit-engine.service';

describe('Marketing tenant-owned reads', () => {
  it('scopes marketing analytics spend to the requested tenant', async () => {
    const prisma = {
      marketingSpend: { findMany: jest.fn().mockResolvedValue([]) },
      order: { findMany: jest.fn().mockResolvedValue([]) },
      orderAttribution: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new MarketingService(prisma as any);

    await service.getAnalytics('tenant-a', undefined, {} as any);

    expect(prisma.marketingSpend.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ tenantId: 'tenant-a' }),
    });
  });

  it('derives the marketing-spend tenant from the trusted order', async () => {
    const order = {
      id: 'order-a',
      tenantId: 'tenant-a',
      createdAt: new Date('2026-08-12T10:00:00.000Z'),
      attribution: { adId: 'meta_ad_123' },
      financials: null,
      shippingCost: 0,
      discountTotal: 0,
      tax: 0,
      paymentStatus: 'UNPAID',
      total: 1000,
      status: 'DELIVERED',
    };
    const prisma = {
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      marketingSpend: { findFirst: jest.fn().mockResolvedValue(null) },
      orderFinancial: { upsert: jest.fn().mockResolvedValue({}) },
      recalculationAudit: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new ProfitEngineService(prisma as any);

    await service.recalculateOrderProfit(order.id);

    expect(prisma.marketingSpend.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenantId: 'tenant-a',
        OR: expect.arrayContaining([
          { ad: { tenantId: 'tenant-a', providerEntityId: 'meta_ad_123' } },
        ]),
      }),
    });
  });
});
