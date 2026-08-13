import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  PricingCalculationStrategy,
  ShippingPricingDeliveryMode,
  ShippingPricingRule,
} from '@prisma/client';
import { ShippingPricingRulesService } from './shipping-pricing-rules.service';

describe('ShippingPricingRulesService', () => {
  const prisma: any = {
    $transaction: jest.fn(),
    store: { findFirst: jest.fn() },
    product: { findFirst: jest.fn() },
    productVariant: { findFirst: jest.fn() },
    wilaya: { findUnique: jest.fn() },
    storeShippingProvider: { findFirst: jest.fn() },
    shippingPricingRule: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const audit = { logAction: jest.fn() };
  const service = new ShippingPricingRulesService(prisma, audit as any);

  const rule = (overrides: Partial<ShippingPricingRule> = {}): ShippingPricingRule => ({
    id: 'rule-1', tenantId: 'tenant-1', storeId: 'store-1', name: 'Home', enabled: true,
    priority: 0, providerId: null, warehouseId: null, wilaya: null, commune: null,
    productCategoryId: null, minWeight: null, maxWeight: null, volumetricWeight: null,
    productId: null, productVariantId: null, wilayaId: null,
    deliveryMode: ShippingPricingDeliveryMode.HOME, storeShippingProviderId: null,
    basePrice: new Prisma.Decimal(500), codFee: new Prisma.Decimal(0),
    insuranceFee: new Prisma.Decimal(0), surcharge: new Prisma.Decimal(0),
    fuelSurcharge: new Prisma.Decimal(0), remoteAreaFee: new Prisma.Decimal(0),
    currency: 'DZD', isFreeShipping: false,
    calculationStrategy: PricingCalculationStrategy.FLAT,
    createdAt: new Date('2026-08-13T00:00:00Z'), updatedAt: new Date('2026-08-13T00:00:00Z'),
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma));
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1' });
    prisma.product.findFirst.mockResolvedValue({ id: 'product-1' });
    prisma.productVariant.findFirst.mockResolvedValue({ id: 'variant-1' });
    prisma.wilaya.findUnique.mockResolvedValue({ id: 'wilaya-16' });
    prisma.storeShippingProvider.findFirst.mockResolvedValue({ id: 'provider-1' });
    prisma.shippingPricingRule.findFirst.mockResolvedValue(null);
    prisma.shippingPricingRule.findMany.mockResolvedValue([]);
    prisma.shippingPricingRule.create.mockResolvedValue(rule());
    prisma.shippingPricingRule.update.mockResolvedValue(rule());
  });

  it('creates a valid store-scoped rule transactionally with normalized identity', async () => {
    await service.createRule('tenant-1', 'store-1', 'user-1', {
      name: ' Home ',
      productId: 'product-1',
      productVariantId: 'variant-1',
      wilayaId: 'wilaya-16',
      commune: ' Alger   Centre ',
      deliveryMode: ShippingPricingDeliveryMode.HOME,
      storeShippingProviderId: 'provider-1',
      currency: 'dzd',
      basePrice: 500,
    });

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(prisma.shippingPricingRule.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 'tenant-1', storeId: 'store-1', name: 'Home',
        commune: 'alger centre', currency: 'DZD',
        calculationStrategy: PricingCalculationStrategy.FLAT,
      }),
    });
  });

  it('prevents normalized duplicate rules and maps serialization conflicts to conflict', async () => {
    prisma.shippingPricingRule.findFirst.mockResolvedValue({ id: 'duplicate' });
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Duplicate', basePrice: 500,
    })).rejects.toBeInstanceOf(ConflictException);

    prisma.$transaction.mockRejectedValue(Object.assign(new Error('serialization'), { code: 'P2034' }));
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Concurrent', basePrice: 500,
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires product ownership and product linkage for variant rules', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Other product', productId: 'product-other', basePrice: 500,
    })).rejects.toThrow('Product is unavailable for this store');

    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Variant only', productVariantId: 'variant-1', basePrice: 500,
    })).rejects.toThrow('requires productId');
  });

  it('rejects cross-store variants and providers', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(null);
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Other variant', productId: 'product-1', productVariantId: 'variant-other', basePrice: 500,
    })).rejects.toThrow('Variant is unavailable');

    prisma.productVariant.findFirst.mockResolvedValue({ id: 'variant-1' });
    prisma.storeShippingProvider.findFirst.mockResolvedValue(null);
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Other provider', storeShippingProviderId: 'provider-other', basePrice: 500,
    })).rejects.toThrow('Shipping provider is unavailable for this store');
  });

  it('requires explicit free-shipping semantics and rejects negative pricing', async () => {
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Implicit zero', basePrice: 0,
    })).rejects.toThrow('explicit free-shipping intent');
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Negative', basePrice: -1,
    })).rejects.toThrow('non-negative');
    await service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Explicit free', basePrice: 0, isFreeShipping: true,
    });
    expect(prisma.shippingPricingRule.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ isFreeShipping: true, storeId: 'store-1' }),
    });
  });

  it('rejects missing store scope and invalid delivery modes at the service boundary', async () => {
    await expect(service.createRule('tenant-1', '', 'user-1', {
      name: 'No store', basePrice: 500,
    })).rejects.toThrow('Explicit tenant and store scope are required');
    await expect(service.createRule('tenant-1', 'store-1', 'user-1', {
      name: 'Office', basePrice: 500, deliveryMode: 'OFFICE' as any,
    })).rejects.toThrow('Invalid shipping delivery mode');
  });

  it('lists and fetches only exact tenant/store-scoped rules', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([rule()]);
    expect(await service.listRules('tenant-1', 'store-1')).toHaveLength(1);
    expect(prisma.shippingPricingRule.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-1', storeId: 'store-1' },
    }));

    prisma.shippingPricingRule.findFirst.mockResolvedValue(rule());
    await service.getRule('tenant-1', 'store-1', 'rule-1');
    expect(prisma.shippingPricingRule.findFirst).toHaveBeenCalledWith({
      where: { id: 'rule-1', tenantId: 'tenant-1', storeId: 'store-1' },
    });
  });

  it('does not expose or mutate legacy storeId-null rows through the new service', async () => {
    prisma.shippingPricingRule.findFirst.mockResolvedValue(null);
    await expect(service.updateRule('tenant-1', 'store-1', 'user-1', 'legacy-rule', {
      enabled: false,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shippingPricingRule.findFirst).toHaveBeenCalledWith({
      where: { id: 'legacy-rule', tenantId: 'tenant-1', storeId: 'store-1' },
    });
  });

  it('enables and disables through the scoped update path', async () => {
    prisma.shippingPricingRule.findFirst
      .mockResolvedValueOnce(rule())
      .mockResolvedValueOnce(null);
    prisma.shippingPricingRule.update.mockResolvedValue(rule({ enabled: false }));
    await expect(service.setEnabled('tenant-1', 'store-1', 'user-1', 'rule-1', false))
      .resolves.toMatchObject({ enabled: false });
  });
});
