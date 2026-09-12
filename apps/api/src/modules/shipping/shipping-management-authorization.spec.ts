import { GUARDS_METADATA, PATH_METADATA, VERSION_METADATA } from '@nestjs/common/constants';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { ShippingCompaniesController } from './shipping-companies.controller';
import { ShippingRatesController } from './shipping-rates.controller';
import { ShippingRatesService } from './shipping-rates.service';

describe('Store-scoped shipping management authorization', () => {
  it('puts companies and nested rates behind explicit Store and permission guards', () => {
    expect(Reflect.getMetadata(PATH_METADATA, ShippingCompaniesController)).toBe(
      'stores/:storeId/shipping-companies',
    );
    expect(Reflect.getMetadata(VERSION_METADATA, ShippingCompaniesController)).toBe('1');
    expect(Reflect.getMetadata(PATH_METADATA, ShippingRatesController)).toBe(
      'stores/:storeId/shipping-companies/:companyId/rates',
    );
    expect(Reflect.getMetadata(VERSION_METADATA, ShippingRatesController)).toBe('1');
    for (const controller of [ShippingCompaniesController, ShippingRatesController]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual(
        expect.arrayContaining([PermissionGuard, StoreAccessGuard]),
      );
    }
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, ShippingCompaniesController.prototype.list,
    )).toEqual([Permissions.SHIPPING_READ]);
    expect(Reflect.getMetadata(
      PERMISSIONS_KEY, ShippingRatesController.prototype.create,
    )).toEqual([Permissions.SHIPPING_MANAGE]);
  });

  it('requires company ownership by tenant and Store before listing rates', async () => {
    const prisma: any = {
      storeShippingProvider: { findFirst: jest.fn().mockResolvedValue(null) },
      shippingRate: { findMany: jest.fn() },
    };
    const service = new ShippingRatesService(prisma, { logAction: jest.fn() } as any);
    await expect(service.listRates('tenant-1', 'store-2', 'company-1'))
      .rejects.toThrow('Shipping company not found');
    expect(prisma.storeShippingProvider.findFirst).toHaveBeenCalledWith({
      where: { id: 'company-1', tenantId: 'tenant-1', storeId: 'store-2' },
      select: { id: true },
    });
    expect(prisma.shippingRate.findMany).not.toHaveBeenCalled();
  });

  it('uses tenant + Store + company + rate for an object lookup', async () => {
    const prisma: any = {
      shippingRate: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new ShippingRatesService(prisma, { logAction: jest.fn() } as any);
    await expect(service.getRate('tenant-1', 'store-2', 'company-1', 'rate-1'))
      .rejects.toThrow('Shipping rate not found');
    expect(prisma.shippingRate.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'rate-1', tenantId: 'tenant-1', storeId: 'store-2',
        storeShippingProviderId: 'company-1',
      },
      include: { wilaya: true },
    });
  });
});
