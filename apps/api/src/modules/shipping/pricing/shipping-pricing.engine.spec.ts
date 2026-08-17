import { BadRequestException } from '@nestjs/common';
import {
  Prisma,
  PricingCalculationStrategy,
  ShippingPricingDeliveryMode,
  ShippingPricingRule,
} from '@prisma/client';
import { ShippingPricingEngine } from './shipping-pricing.engine';

describe('ShippingPricingEngine', () => {
  const prisma = {
    store: { findFirst: jest.fn() },
    wilaya: { findUnique: jest.fn() },
    storeShippingProvider: { findFirst: jest.fn() },
    productVariant: { findMany: jest.fn() },
    shippingPricingRule: { findMany: jest.fn() },
  };
  const engine = new ShippingPricingEngine(prisma as any);

  const context = (overrides: Record<string, unknown> = {}) => ({
    tenantId: 'tenant-1',
    storeId: 'store-1',
    items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 1 }],
    wilayaId: 'wilaya-16',
    commune: 'Alger Centre',
    deliveryMode: ShippingPricingDeliveryMode.HOME,
    currency: 'DZD',
    ...overrides,
  });

  const rule = (overrides: Partial<ShippingPricingRule> = {}): ShippingPricingRule => ({
    id: 'rule-default',
    tenantId: 'tenant-1',
    name: 'Default',
    enabled: true,
    priority: 0,
    providerId: null,
    warehouseId: null,
    wilaya: null,
    commune: null,
    productCategoryId: null,
    minWeight: null,
    maxWeight: null,
    volumetricWeight: null,
    storeId: 'store-1',
    productId: null,
    productVariantId: null,
    wilayaId: null,
    deliveryMode: null,
    storeShippingProviderId: null,
    basePrice: new Prisma.Decimal(500),
    codFee: new Prisma.Decimal(0),
    insuranceFee: new Prisma.Decimal(0),
    surcharge: new Prisma.Decimal(0),
    fuelSurcharge: new Prisma.Decimal(0),
    remoteAreaFee: new Prisma.Decimal(0),
    currency: 'DZD',
    isFreeShipping: false,
    calculationStrategy: PricingCalculationStrategy.FLAT,
    createdAt: new Date('2026-08-13T00:00:00Z'),
    updatedAt: new Date('2026-08-13T00:00:00Z'),
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1' });
    prisma.wilaya.findUnique.mockResolvedValue({ id: 'wilaya-16' });
    prisma.storeShippingProvider.findFirst.mockResolvedValue({ id: 'provider-1' });
    prisma.productVariant.findMany.mockResolvedValue([
      { id: 'variant-1', productId: 'product-1' },
      { id: 'variant-2', productId: 'product-2' },
    ]);
    prisma.shippingPricingRule.findMany.mockResolvedValue([rule()]);
  });

  it('resolves a store default and sums Decimal pricing components', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ basePrice: new Prisma.Decimal(400), codFee: new Prisma.Decimal(100) }),
    ]);
    const result = await engine.resolve(context());
    expect(result.amount.toString()).toBe('500');
    expect(result.currency).toBe('DZD');
  });

  it.each([
    ShippingPricingDeliveryMode.HOME,
    ShippingPricingDeliveryMode.STOP_DESK,
  ])('prefers an exact %s delivery-mode rule', async (deliveryMode) => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule(),
      rule({ id: 'mode', deliveryMode, basePrice: new Prisma.Decimal(650) }),
    ]);
    const result = await engine.resolve(context({ deliveryMode }));
    expect(result.lines[0].ruleId).toBe('mode');
  });

  it('prefers commune over Wilaya and Wilaya over store defaults', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule(),
      rule({ id: 'wilaya', wilayaId: 'wilaya-16', basePrice: new Prisma.Decimal(600) }),
      rule({ id: 'commune', commune: 'alger centre', basePrice: new Prisma.Decimal(700) }),
    ]);
    const result = await engine.resolve(context({ commune: '  ALGER   CENTRE ' }));
    expect(result.lines[0].ruleId).toBe('commune');
  });

  it('prefers product rules and variant rules over product rules', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'product', productId: 'product-1', basePrice: new Prisma.Decimal(700) }),
      rule({
        id: 'variant',
        productId: 'product-1',
        productVariantId: 'variant-1',
        basePrice: new Prisma.Decimal(800),
      }),
    ]);
    const result = await engine.resolve(context());
    expect(result.lines[0].ruleId).toBe('variant');
  });

  it('prefers provider-specific over generic rules and otherwise uses generic fallback', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'generic' }),
      rule({ id: 'provider', storeShippingProviderId: 'provider-1', basePrice: new Prisma.Decimal(700) }),
    ]);
    await expect(engine.resolve(context())).resolves.toMatchObject({
      lines: [expect.objectContaining({ ruleId: 'generic' })],
    });
    await expect(engine.resolve(context({ storeShippingProviderId: 'provider-1' }))).resolves.toMatchObject({
      lines: [expect.objectContaining({ ruleId: 'provider' })],
    });
  });

  it('uses priority and then ascending lexical rule ID as stable tie-breakers', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'z-rule', priority: 5 }),
      rule({ id: 'a-rule', priority: 5 }),
      rule({ id: 'higher', priority: 10 }),
    ]);
    expect((await engine.resolve(context())).lines[0].ruleId).toBe('higher');
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'z-rule', priority: 5 }),
      rule({ id: 'a-rule', priority: 5 }),
    ]);
    expect((await engine.resolve(context())).lines[0].ruleId).toBe('a-rule');
  });

  it('chooses the maximum resolved line amount independent of cart order', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'p1', productId: 'product-1', basePrice: new Prisma.Decimal(400) }),
      rule({ id: 'p2', productId: 'product-2', basePrice: new Prisma.Decimal(900) }),
    ]);
    const items = [
      { productId: 'product-1', productVariantId: 'variant-1', quantity: 2 },
      { productId: 'product-2', productVariantId: 'variant-2', quantity: 1 },
    ];
    expect((await engine.resolve(context({ items }))).amount.toString()).toBe('900');
    expect((await engine.resolve(context({ items: [...items].reverse() }))).amount.toString()).toBe('900');
  });

  it('keeps a mixed free and paid cart paid, and allows zero only when all lines are explicitly free', async () => {
    const items = [
      { productId: 'product-1', productVariantId: 'variant-1', quantity: 1 },
      { productId: 'product-2', productVariantId: 'variant-2', quantity: 1 },
    ];
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'free', productId: 'product-1', basePrice: new Prisma.Decimal(0), isFreeShipping: true }),
      rule({ id: 'paid', productId: 'product-2', basePrice: new Prisma.Decimal(800) }),
    ]);
    const mixed = await engine.resolve(context({ items }));
    expect(mixed.amount.toString()).toBe('800');
    expect(mixed.explicitFreeShipping).toBe(false);

    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ id: 'free-1', productId: 'product-1', basePrice: new Prisma.Decimal(0), isFreeShipping: true }),
      rule({ id: 'free-2', productId: 'product-2', basePrice: new Prisma.Decimal(0), isFreeShipping: true }),
    ]);
    const free = await engine.resolve(context({ items }));
    expect(free.amount.isZero()).toBe(true);
    expect(free.explicitFreeShipping).toBe(true);
  });

  it('fails closed for missing, implicit-zero, negative, and unsupported rules', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([]);
    await expect(engine.resolve(context())).rejects.toThrow('No applicable shipping pricing rule');

    prisma.shippingPricingRule.findMany.mockResolvedValue([rule({ basePrice: new Prisma.Decimal(0) })]);
    await expect(engine.resolve(context())).rejects.toThrow('explicit free-shipping intent');

    prisma.shippingPricingRule.findMany.mockResolvedValue([rule({ basePrice: new Prisma.Decimal(-1) })]);
    await expect(engine.resolve(context())).rejects.toThrow('cannot be negative');

    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ calculationStrategy: PricingCalculationStrategy.CUSTOM }),
    ]);
    await expect(engine.resolve(context())).rejects.toThrow('Unsupported shipping pricing');
  });

  it('rejects invalid currency and invalid Wilaya', async () => {
    await expect(engine.resolve(context({ currency: 'DZD!' }))).rejects.toThrow('Invalid shipping currency');
    prisma.wilaya.findUnique.mockResolvedValue(null);
    await expect(engine.resolve(context())).rejects.toThrow('Selected Wilaya is not configured');
  });

  it('fails closed for cross-tenant/store rules and cross-store product/variant ownership', async () => {
    prisma.shippingPricingRule.findMany.mockResolvedValue([
      rule({ tenantId: 'tenant-2' }),
      rule({ id: 'other-store', storeId: 'store-2' }),
    ]);
    await expect(engine.resolve(context())).rejects.toThrow('No applicable shipping pricing rule');

    prisma.productVariant.findMany.mockResolvedValue([{ id: 'variant-1', productId: 'other-product' }]);
    await expect(engine.resolve(context())).rejects.toThrow('shipping-pricing item is unavailable');
  });

  it('rejects cross-store providers without falling back to another provider', async () => {
    prisma.storeShippingProvider.findFirst.mockResolvedValue(null);
    await expect(engine.resolve(context({ storeShippingProviderId: 'provider-other' })))
      .rejects.toThrow('Shipping provider is unavailable for this store');
  });

  it('queries only enabled, store-scoped, tenant-scoped rules in the requested currency', async () => {
    await engine.resolve(context());
    expect(prisma.shippingPricingRule.findMany).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-1',
        storeId: 'store-1',
        enabled: true,
        currency: 'DZD',
      },
    });
  });

  it('uses one supplied transaction client for every ownership and rule read', async () => {
    const tx = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-1' }) },
      wilaya: { findUnique: jest.fn().mockResolvedValue({ id: 'wilaya-16' }) },
      storeShippingProvider: { findFirst: jest.fn() },
      productVariant: {
        findMany: jest.fn().mockResolvedValue([{ id: 'variant-1', productId: 'product-1' }]),
      },
      shippingPricingRule: { findMany: jest.fn().mockResolvedValue([rule()]) },
    } as any;

    await engine.resolve(context(), tx);

    expect(tx.store.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.wilaya.findUnique).toHaveBeenCalledTimes(1);
    expect(tx.productVariant.findMany).toHaveBeenCalledTimes(1);
    expect(tx.shippingPricingRule.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.store.findFirst).not.toHaveBeenCalled();
    expect(prisma.shippingPricingRule.findMany).not.toHaveBeenCalled();
  });
});
