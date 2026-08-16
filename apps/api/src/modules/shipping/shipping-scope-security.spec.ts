import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ShipmentsService } from './shipments.service';
import { ShippingCompaniesService } from './shipping-companies.service';

describe('Shipping scope security', () => {
  describe('shipping company configuration', () => {
    let prisma: any;
    let service: ShippingCompaniesService;

    beforeEach(() => {
      prisma = {
        store: { findFirst: jest.fn() },
        shippingProvider: { upsert: jest.fn() },
        storeShippingProvider: {
          findFirst: jest.fn(),
          create: jest.fn(),
        },
      };
      service = new ShippingCompaniesService(prisma, { logAction: jest.fn() } as any);
    });

    it('selects the exact requested store inside the tenant', async () => {
      prisma.store.findFirst.mockResolvedValue({ id: 'store-b' });
      prisma.shippingProvider.upsert.mockResolvedValue({ id: 'provider-a' });
      prisma.storeShippingProvider.findFirst.mockResolvedValue(null);
      prisma.storeShippingProvider.create.mockResolvedValue({ id: 'company-a', storeId: 'store-b' });

      await expect(service.createCompany('tenant-a', 'user-a', {
        storeId: 'store-b',
        code: 'MOCK',
      })).resolves.toMatchObject({ storeId: 'store-b' });
      expect(prisma.store.findFirst).toHaveBeenCalledWith({
        where: { id: 'store-b', tenantId: 'tenant-a', deletedAt: null },
      });
      expect(prisma.storeShippingProvider.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenantId: 'tenant-a', storeId: 'store-b' }),
        }),
      );
    });

    it('fails closed when storeId is omitted instead of choosing the first store', async () => {
      await expect(service.createCompany('tenant-a', 'user-a', {
        code: 'MOCK',
      } as any)).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.store.findFirst).not.toHaveBeenCalled();
      expect(prisma.shippingProvider.upsert).not.toHaveBeenCalled();
    });

    it('rejects a requested store outside the tenant', async () => {
      prisma.store.findFirst.mockResolvedValue(null);
      await expect(service.createCompany('tenant-a', 'user-a', {
        storeId: 'store-b',
        code: 'MOCK',
      })).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.store.findFirst).toHaveBeenCalledWith({
        where: { id: 'store-b', tenantId: 'tenant-a', deletedAt: null },
      });
      expect(prisma.shippingProvider.upsert).not.toHaveBeenCalled();
    });
  });

  describe('legacy shipment creation entrypoint', () => {
    it('fails closed instead of selecting a warehouse, provider, or account implicitly', async () => {
      const service = new ShipmentsService(
        {} as any,
        {} as any,
        { logAction: jest.fn() } as any,
        { emit: jest.fn() } as any,
        { transitionShipment: jest.fn() } as any,
      );

      await expect(service.createShipmentForOrder()).rejects.toThrow(
        'explicit store-scoped shipment handoff endpoint',
      );
    });
  });
});
