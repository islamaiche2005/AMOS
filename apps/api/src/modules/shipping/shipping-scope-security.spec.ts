import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FulfillmentStatus } from '@prisma/client';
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

  describe('shipment warehouse resolution', () => {
    let prisma: any;
    let service: ShipmentsService;
    const order = {
      id: 'order-a',
      tenantId: 'tenant-a',
      storeId: 'store-a',
      warehouseId: 'warehouse-b',
      total: 100,
      address: {
        customerName: 'Customer',
        customerPhone: '0550000000',
        address: 'Address',
        wilayaId: '16',
        communeId: '1601',
      },
      items: [],
      fulfillment: {
        id: 'fulfillment-a',
        tenantId: 'tenant-a',
        storeId: 'store-a',
        warehouseId: 'warehouse-b',
        status: FulfillmentStatus.READY,
      },
    };

    beforeEach(() => {
      prisma = {
        order: { findUnique: jest.fn().mockResolvedValue(order) },
        shipment: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'shipment-a', warehouseId: 'warehouse-b' }),
        },
        warehouse: { findFirst: jest.fn().mockResolvedValue({ id: 'warehouse-b' }) },
        shipmentProvider: { upsert: jest.fn().mockResolvedValue({ id: 'provider-a' }) },
      };
      service = new ShipmentsService(
        prisma,
        {} as any,
        { logAction: jest.fn() } as any,
        { emit: jest.fn() } as any,
        { transitionShipment: jest.fn() } as any,
      );
    });

    it('selects the exact warehouse assigned to the already-scoped order', async () => {
      await expect(
        service.createShipmentForOrder('tenant-a', 'user-a', 'order-a'),
      ).resolves.toMatchObject({ warehouseId: 'warehouse-b' });
      expect(prisma.order.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'order-a', tenantId: 'tenant-a' } }),
      );
      expect(prisma.warehouse.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'warehouse-b',
          tenantId: 'tenant-a',
          storeId: 'store-a',
          isActive: true,
          deletedAt: null,
        },
      });
      expect(prisma.shipment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-a',
            orderId: 'order-a',
            warehouseId: 'warehouse-b',
          }),
        }),
      );
    });

    it('fails closed when the scoped order has no warehouse assignment', async () => {
      prisma.order.findUnique.mockResolvedValue({
        ...order,
        warehouseId: null,
        fulfillment: { ...order.fulfillment, warehouseId: null },
      });
      await expect(
        service.createShipmentForOrder('tenant-a', 'user-a', 'order-a'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
      expect(prisma.shipmentProvider.upsert).not.toHaveBeenCalled();
    });

    it('rejects shipment creation before canonical fulfillment READY', async () => {
      prisma.order.findUnique.mockResolvedValue({
        ...order,
        fulfillment: { ...order.fulfillment, status: FulfillmentStatus.PACKED },
      });
      await expect(
        service.createShipmentForOrder('tenant-a', 'user-a', 'order-a'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.shipment.findFirst).not.toHaveBeenCalled();
      expect(prisma.shipmentProvider.upsert).not.toHaveBeenCalled();
    });

    it('rejects fulfillment warehouse mismatch before provider or shipment writes', async () => {
      prisma.order.findUnique.mockResolvedValue({
        ...order,
        fulfillment: { ...order.fulfillment, warehouseId: 'warehouse-foreign' },
      });
      await expect(
        service.createShipmentForOrder('tenant-a', 'user-a', 'order-a'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.shipment.findFirst).not.toHaveBeenCalled();
      expect(prisma.shipmentProvider.upsert).not.toHaveBeenCalled();
    });

    it('rejects an assigned warehouse outside the order tenant/store scope', async () => {
      prisma.warehouse.findFirst.mockResolvedValue(null);
      await expect(
        service.createShipmentForOrder('tenant-a', 'user-a', 'order-a'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.warehouse.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'warehouse-b',
          tenantId: 'tenant-a',
          storeId: 'store-a',
          isActive: true,
          deletedAt: null,
        },
      });
      expect(prisma.shipmentProvider.upsert).not.toHaveBeenCalled();
    });
  });
});
