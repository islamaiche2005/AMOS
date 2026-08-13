import { DeliveryType } from '@prisma/client';
import { ShippingModifier } from './shipping.modifier';

describe('ShippingModifier', () => {
  const shippingEngine = { calculateCost: jest.fn() };
  const modifier = new ShippingModifier(shippingEngine as any);

  beforeEach(() => {
    jest.clearAllMocks();
    shippingEngine.calculateCost.mockResolvedValue(700);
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

  it('preserves an explicitly applied server-side free-shipping rule', async () => {
    const context: any = {
      shippingCost: 0,
      shippingMethodId: 'wilaya',
      freeShippingApplied: true,
    };
    await expect(modifier.apply(context)).resolves.toBe(context);
    expect(shippingEngine.calculateCost).not.toHaveBeenCalled();
  });
});
