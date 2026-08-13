import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DeliveryType } from '@prisma/client';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { AlgeriaDeliveryMode } from '../algeria-commerce-pack/algeria-commerce-pack.types';
import { CheckoutRequestDto } from './dto/checkout-request.dto';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  const ordersService = { create: jest.fn() };
  const redisClient = { get: jest.fn(), set: jest.fn() };
  const prisma = {
    store: { findFirst: jest.fn() },
    wilaya: { findUnique: jest.fn() },
    productVariant: { findFirst: jest.fn() },
  };
  const pack = new AlgeriaCommercePackService();
  const service = new CheckoutService(
    ordersService as any,
    redisClient as any,
    prisma as any,
    pack,
  );

  const validDto = (): CheckoutRequestDto => ({
    storeId: '11111111-1111-4111-8111-111111111111',
    fullName: '  Amina Test  ',
    phone: '0555 12 34 56',
    secondaryPhone: '00213 666 12 34 56',
    email: ' AMINA@EXAMPLE.COM ',
    wilaya: '16',
    commune: '  Alger Centre  ',
    addressLine: '  10 Rue Didouche  ',
    landmark: '  Grande Poste  ',
    deliveryNotes: '  Call first  ',
    deliveryMode: AlgeriaDeliveryMode.HOME,
    items: [{
      productId: '22222222-2222-4222-8222-222222222222',
      productVariantId: '33333333-3333-4333-8333-333333333333',
      quantity: 2,
    }],
    customerNote: '  Fragile  ',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    redisClient.get.mockResolvedValue(null);
    redisClient.set.mockResolvedValue('OK');
    prisma.store.findFirst.mockResolvedValue({ id: validDto().storeId });
    prisma.wilaya.findUnique.mockResolvedValue({ id: 'wilaya-db-16' });
    prisma.productVariant.findFirst.mockResolvedValue({ id: validDto().items[0].productVariantId });
    ordersService.create.mockResolvedValue({ id: 'order-1', total: 2500 });
  });

  it('normalizes a valid Algeria checkout before canonical order creation', async () => {
    await service.processCheckout('tenant-1', 'user-1', 'idem-1', validDto());

    expect(ordersService.create).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      expect.objectContaining({
        storeId: validDto().storeId,
        customerName: 'Amina Test',
        customerPhone: '+213555123456',
        customerPhone2: '+213666123456',
        customerEmail: 'amina@example.com',
        wilayaId: 'wilaya-db-16',
        communeId: 'Alger Centre',
        address: '10 Rue Didouche',
        deliveryType: DeliveryType.HOME,
        notes: 'Fragile',
      }),
      {
        currency: 'DZD',
        shippingPricing: {
          commune: 'Alger Centre',
          deliveryMode: 'HOME',
          storeShippingProviderId: undefined,
        },
      },
    );
  });

  it('rejects an invalid primary phone before persistence', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-2', { ...validDto(), phone: '1234' },
    )).rejects.toThrow(BadRequestException);
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid secondary phone before persistence', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-3', { ...validDto(), secondaryPhone: '+331234' },
    )).rejects.toThrow(BadRequestException);
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('resolves a stable Wilaya code to the persisted Wilaya ID', async () => {
    await service.processCheckout('tenant-1', 'user-1', 'idem-4', {
      ...validDto(),
      wilaya: 'dz-wilaya-16',
    });
    expect(prisma.wilaya.findUnique).toHaveBeenCalledWith({
      where: { code: 16 },
      select: { id: true },
    });
  });

  it('rejects an invalid Wilaya', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-5', { ...validDto(), wilaya: '99' },
    )).rejects.toThrow('Unknown Algerian Wilaya');
  });

  it('rejects a valid Pack Wilaya missing from persistence', async () => {
    prisma.wilaya.findUnique.mockResolvedValue(null);
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-6', validDto(),
    )).rejects.toThrow('Selected Wilaya is not configured');
  });

  it('maps HOME to the legacy boundary only when calling OrdersService', async () => {
    await service.processCheckout('tenant-1', 'user-1', 'idem-7', validDto());
    expect(ordersService.create.mock.calls[0][2].deliveryType).toBe(DeliveryType.HOME);
  });

  it('maps STOP_DESK to legacy OFFICE only at the order boundary', async () => {
    await service.processCheckout('tenant-1', 'user-1', 'idem-8', {
      ...validDto(),
      deliveryMode: AlgeriaDeliveryMode.STOP_DESK,
    });
    expect(ordersService.create.mock.calls[0][2].deliveryType).toBe(DeliveryType.OFFICE);
  });

  it('passes only an optional store-scoped provider identifier into server pricing context', async () => {
    const storeShippingProviderId = '44444444-4444-4444-8444-444444444444';
    await service.processCheckout('tenant-1', 'user-1', 'idem-provider', {
      ...validDto(),
      storeShippingProviderId,
    });
    expect(ordersService.create.mock.calls[0][3]).toEqual({
      currency: 'DZD',
      shippingPricing: {
        commune: 'Alger Centre',
        deliveryMode: 'HOME',
        storeShippingProviderId,
      },
    });
  });

  it('rejects legacy OFFICE as checkout-domain input', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-9', { ...validDto(), deliveryMode: 'OFFICE' as any },
    )).rejects.toThrow('Unknown Algeria delivery mode');
  });

  it('fails closed when the target store is outside the tenant or unavailable', async () => {
    prisma.store.findFirst.mockResolvedValue(null);
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-10', validDto(),
    )).rejects.toThrow('Target store is unavailable');
    expect(prisma.store.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-1', id: validDto().storeId }),
    }));
  });

  it('fails closed for a cross-store, cross-tenant, inactive, or invalid item', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(null);
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-item', validDto(),
    )).rejects.toThrow('A checkout item is unavailable');
    expect(prisma.productVariant.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenantId: 'tenant-1',
        product: expect.objectContaining({
          tenantId: 'tenant-1',
          storeId: validDto().storeId,
          visibility: 'PUBLIC',
        }),
      }),
      select: { id: true },
    });
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('rejects invalid quantities even outside the HTTP validation pipe', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-qty', {
        ...validDto(),
        items: [{ ...validDto().items[0], quantity: 0 }],
      },
    )).rejects.toThrow('Quantity must be a positive integer');
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('does not forward client price, shipping amount, or internal state fields', async () => {
    const malicious = {
      ...validDto(),
      shippingAmount: 1,
      subtotal: 1,
      total: 1,
      status: 'DELIVERED',
      codState: 'SETTLED',
      shippingPricingRuleId: 'attacker-rule',
      shippingMethodId: 'attacker-method',
      items: [{ ...validDto().items[0], unitPrice: 1 }],
    } as any;
    await service.processCheckout('tenant-1', 'user-1', 'idem-11', malicious);
    const canonical = ordersService.create.mock.calls[0][2];
    expect(canonical).not.toHaveProperty('shippingAmount');
    expect(canonical).not.toHaveProperty('subtotal');
    expect(canonical).not.toHaveProperty('total');
    expect(canonical).not.toHaveProperty('status');
    expect(canonical).not.toHaveProperty('codState');
    expect(canonical).not.toHaveProperty('shippingPricingRuleId');
    expect(canonical).not.toHaveProperty('shippingMethodId');
    expect(canonical.items[0]).not.toHaveProperty('unitPrice');
  });

  it('uses tenant/store-scoped idempotency and replays the same response', async () => {
    redisClient.get.mockResolvedValue(JSON.stringify({
      fingerprint: (service as any).generateRequestFingerprint(validDto()),
      response: { id: 'existing-order' },
    }));
    await expect(service.processCheckout(
      'tenant-1', 'user-1', 'idem-12', validDto(),
    )).resolves.toEqual({ id: 'existing-order' });
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('requires an idempotency key', async () => {
    await expect(service.processCheckout(
      'tenant-1', 'user-1', '', validDto(),
    )).rejects.toThrow('Idempotency-Key header is required');
  });
});

describe('CheckoutRequestDto security boundary', () => {
  const plain = {
    storeId: '11111111-1111-4111-8111-111111111111',
    fullName: 'Amina Test',
    phone: '0555123456',
    wilaya: '16',
    commune: 'Alger Centre',
    addressLine: '10 Rue Didouche',
    deliveryMode: 'HOME',
    items: [{
      productId: '22222222-2222-4222-8222-222222222222',
      productVariantId: '33333333-3333-4333-8333-333333333333',
      quantity: 1,
    }],
  };

  const errorsFor = (input: Record<string, unknown>) => validate(
    plainToInstance(CheckoutRequestDto, input),
    { whitelist: true, forbidNonWhitelisted: true },
  );

  it('accepts positive integer quantities', async () => {
    await expect(errorsFor(plain)).resolves.toHaveLength(0);
  });

  it('rejects invalid quantities', async () => {
    const errors = await errorsFor({ ...plain, items: [{ ...plain.items[0], quantity: 0 }] });
    expect(errors.some((error) => error.property === 'items')).toBe(true);
  });

  it('rejects client pricing and internal state authority', async () => {
    const errors = await errorsFor({
      ...plain,
      shippingAmount: 1,
      shippingMethodId: 'attacker-method',
      total: 1,
      status: 'DELIVERED',
    });
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['shippingAmount', 'shippingMethodId', 'total', 'status']),
    );
  });

  it('rejects OFFICE as a canonical checkout delivery mode', async () => {
    const errors = await errorsFor({ ...plain, deliveryMode: 'OFFICE' });
    expect(errors.some((error) => error.property === 'deliveryMode')).toBe(true);
  });
});
