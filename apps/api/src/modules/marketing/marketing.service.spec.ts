import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MarketingService } from './marketing.service';

describe('MarketingService object authorization', () => {
  function harness() {
    const prisma: any = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-1' }) },
      marketingPixel: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      marketingSpend: { findMany: jest.fn() },
    };
    prisma.$transaction = jest.fn(async (operation: (tx: any) => unknown) => operation(prisma));
    return { prisma, service: new MarketingService(prisma) };
  }

  it('uses tenant + Store + object id for pixel reads', async () => {
    const h = harness();
    h.prisma.marketingPixel.findFirst.mockResolvedValue(null);
    await expect(h.service.getPixelById(
      'tenant-1', 'store-2', 'pixel-1',
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(h.prisma.marketingPixel.findFirst).toHaveBeenCalledWith({
      where: { id: 'pixel-1', tenantId: 'tenant-1', storeId: 'store-2' },
    });
  });

  it('rejects recursively nested secrets before persistence', async () => {
    const h = harness();
    await expect(h.service.createPixel('tenant-1', 'store-1', {
      provider: 'meta', pixelId: '123', name: 'Main',
      settings: { nested: { accessToken: 'secret' } },
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns a safe Store projection without tenant internals', async () => {
    const h = harness();
    h.prisma.marketingPixel.findMany.mockResolvedValue([{
      id: 'pixel-1', tenantId: 'tenant-1', storeId: 'store-1', provider: 'meta',
      pixelId: '123', name: 'Main', isActive: true,
      settings: { label: 'safe', apiToken: 'legacy-secret-value' },
      createdAt: new Date(), updatedAt: new Date(),
    }]);
    const [pixel] = await h.service.getPixels('tenant-1', 'store-1');
    expect(pixel).toMatchObject({ id: 'pixel-1', storeId: 'store-1', provider: 'meta' });
    expect(pixel).not.toHaveProperty('tenantId');
    expect(JSON.stringify(pixel)).not.toContain('legacy-secret-value');
    expect(h.prisma.marketingPixel.findMany).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-1', storeId: 'store-1' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('rejects cross-Store update and delete before object mutation', async () => {
    const h = harness();
    h.prisma.marketingPixel.findFirst.mockResolvedValue(null);
    await expect(h.service.updatePixel(
      'tenant-1', 'store-2', 'pixel-1', { isActive: false },
    )).rejects.toBeInstanceOf(NotFoundException);
    await expect(h.service.deletePixel(
      'tenant-1', 'store-2', 'pixel-1',
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(h.prisma.marketingPixel.update).not.toHaveBeenCalled();
    expect(h.prisma.marketingPixel.delete).not.toHaveBeenCalled();
  });

  it('rejects a cross-tenant Store before list access', async () => {
    const h = harness();
    h.prisma.store.findFirst.mockResolvedValue(null);
    await expect(h.service.getPixels('tenant-2', 'store-1'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(h.prisma.marketingPixel.findMany).not.toHaveBeenCalled();
  });

  it('fails Store analytics closed without querying tenant-wide spend', async () => {
    const h = harness();
    await expect(h.service.getAnalytics('tenant-1', 'store-1', {}))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.prisma.marketingSpend.findMany).not.toHaveBeenCalled();
  });
});
