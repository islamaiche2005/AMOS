import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { ShipmentsController } from './shipments.controller';
import { ShipmentsService } from './shipments.service';
import { ShippingCompaniesService } from './shipping-companies.service';
import { ShippingModule } from './shipping.module';

describe('Shipping scope security', () => {
  describe('shipping company configuration', () => {
    let prisma: any;
    let service: ShippingCompaniesService;

    beforeEach(() => {
      prisma = {
        store: { findFirst: jest.fn() },
        shippingProvider: { findFirst: jest.fn() },
        storeShippingProvider: {
          findFirst: jest.fn(),
          create: jest.fn(),
        },
      };
      prisma.$transaction = jest.fn(async (operation: (tx: any) => unknown) => operation(prisma));
      service = new ShippingCompaniesService(prisma, { logAction: jest.fn() } as any);
    });

    it('selects the exact requested Store and an existing active provider', async () => {
      prisma.store.findFirst.mockResolvedValue({ id: 'store-b' });
      prisma.shippingProvider.findFirst.mockResolvedValue({
        id: 'provider-a', code: 'MOCK', name: 'Mock', isActive: true,
      });
      prisma.storeShippingProvider.findFirst.mockResolvedValue(null);
      prisma.storeShippingProvider.create.mockResolvedValue({
        id: 'company-a', storeId: 'store-b', shippingProviderId: 'provider-a',
        displayName: 'Mock', isActive: true, isDefault: false, settings: {},
        shippingProvider: { id: 'provider-a', code: 'MOCK', name: 'Mock' },
      });

      await expect(service.createCompany('tenant-a', 'store-b', 'user-a', {
        code: 'mock',
      })).resolves.toMatchObject({ storeId: 'store-b', code: 'MOCK' });
      expect(prisma.store.findFirst).toHaveBeenCalledWith({
        where: { id: 'store-b', tenantId: 'tenant-a', deletedAt: null },
        select: { id: true },
      });
      expect(prisma.shippingProvider.findFirst).toHaveBeenCalledWith({
        where: { code: 'MOCK', isActive: true },
      });
      expect(prisma.storeShippingProvider.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenantId: 'tenant-a', storeId: 'store-b' }),
        }),
      );
    });

    it('rejects a Store outside the tenant without provider access', async () => {
      prisma.store.findFirst.mockResolvedValue(null);
      await expect(service.createCompany('tenant-a', 'store-b', 'user-a', {
        code: 'MOCK',
      })).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.shippingProvider.findFirst).not.toHaveBeenCalled();
    });

    it('does not fabricate client-selected global providers', async () => {
      prisma.store.findFirst.mockResolvedValue({ id: 'store-b' });
      prisma.shippingProvider.findFirst.mockResolvedValue(null);
      await expect(service.createCompany('tenant-a', 'store-b', 'user-a', {
        code: 'ATTACKER_PROVIDER',
      })).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.storeShippingProvider.create).not.toHaveBeenCalled();
    });

    it('rejects secrets recursively in non-secret shipping settings', async () => {
      await expect(service.createCompany('tenant-a', 'store-b', 'user-a', {
        code: 'MOCK', settings: { nested: { apiToken: 'secret' } },
      })).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('legacy shipment entrypoints', () => {
    it('does not register the tenant-only legacy controller', () => {
      const controllers = Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, ShippingModule);
      expect(controllers).not.toContain(ShipmentsController);
    });

    it('fails closed instead of selecting a warehouse, provider, or account implicitly', async () => {
      const service = new ShipmentsService(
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
