import { DeliveryType, Prisma, ShippingPricingDeliveryMode } from '@prisma/client';
import { ShippingModifier } from './shipping.modifier';

describe('ShippingModifier', () => {
  const shippingEngine = { calculateCost: jest.fn(), resolveStorePricing: jest.fn() };
  const modifier = new ShippingModifier(shippingEngine as any);

  beforeEach(() => {
    jest.clearAllMocks();
    shippingEngine.calculateCost.mockResolvedValue(700);
    shippingEngine.resolveStorePricing.mockResolvedValue({
      amount: new Prisma.Decimal(850), currency: 'DZD', explicitFreeShipping: false, lines: [],
    });
  });

  it('resolves a zero-initialized shipping amount on the server', async () => {
    const context: any = {
      tenantId: 'tenant-1', storeId: 'store-1', items: [], subtotal: 2400,
      shippingCost: 0, shippingMethodId: 'wilaya', wilayaId: 'wilaya-16',
      deliveryType: DeliveryType.OFFICE,
    };
    const result = await modifier.apply(context);
    expect(shippingEngine.calculateCost).toHaveBeenCalledWith('wilaya', {
      tenantId: 'tenant-1',
      storeId: 'store-1',
      wilayaId: 'wilaya-16',
      deliveryType: DeliveryType.OFFICE,
      subtotal: 2400,
    });
    expect(result.shippingCost).toBe(700);
  });

  it('leaves shipping at zero only when no server method is selected', async () => {
    const context: any = { shippingCost: 0 };
    await expect(modifier.apply(context)).resolves.toBe(context);
    expect(shippingEngine.calculateCost).not.toHaveBeenCalled();
  });

  it('uses the store-scoped P1-4 resolver as the authoritative shipping calculation', async () => {
    const context: any = {
      tenantId: 'tenant-1', storeId: 'store-1',
      items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 2 }],
      wilayaId: 'wilaya-16', shippingCost: 0,
      storeShippingPricing: {
        commune: 'Alger Centre', deliveryMode: ShippingPricingDeliveryMode.HOME,
        storeShippingProviderId: 'provider-1', currency: 'DZD',
      },
    };
    const result = await modifier.apply(context);
    expect(shippingEngine.resolveStorePricing).toHaveBeenCalledWith({
      tenantId: 'tenant-1', storeId: 'store-1',
      items: [{ productId: 'product-1', productVariantId: 'variant-1', quantity: 2 }],
      wilayaId: 'wilaya-16', commune: 'Alger Centre',
      deliveryMode: ShippingPricingDeliveryMode.HOME,
      storeShippingProviderId: 'provider-1', currency: 'DZD',
    });
    expect(result.shippingCost).toBe(850);
    expect(shippingEngine.calculateCost).not.toHaveBeenCalled();
  });

  it('preserves an explicitly applied server-side free-shipping rule', async () => {
    const context: any = {
      shippingCost: 0,
      shippingMethodId: 'wilaya',
      freeShippingApplied: true,
    };
    await expect(modifier.apply(context)).resolves.toBe(context);
    expect(shippingEngine.calculateCost).not.toHaveBeenCalled();
    expect(shippingEngine.resolveStorePricing).not.toHaveBeenCalled();
  });
});
