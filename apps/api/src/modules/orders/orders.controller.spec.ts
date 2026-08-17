import { BadRequestException } from '@nestjs/common';
import { DeliveryType } from '@prisma/client';
import { OrdersController } from './orders.controller';

describe('OrdersController durable creation boundary', () => {
  const ordersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOperationalDetail: jest.fn(),
    findOne: jest.fn(),
    updateStatus: jest.fn(),
  };
  const controller = new OrdersController(ordersService as any);
  const dto: any = {
    storeId: '11111111-1111-4111-8111-111111111111',
    customerName: 'Amina',
    customerPhone: '+213555000000',
    wilayaId: 'wilaya-16',
    communeId: 'Alger Centre',
    address: '10 Rue',
    deliveryType: DeliveryType.HOME,
    items: [{
      productId: '22222222-2222-4222-8222-222222222222',
      productVariantId: '33333333-3333-4333-8333-333333333333',
      quantity: 1,
    }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    ordersService.create.mockResolvedValue({ id: 'order-1' });
  });

  it('requires an idempotency key for authenticated direct order creation', () => {
    expect(() => controller.create('tenant-1', 'user-1', '', dto))
      .toThrow(BadRequestException);
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('passes only cryptographic hashes into the canonical service', async () => {
    await controller.create('tenant-1', 'user-1', 'raw-order-key', dto);

    expect(ordersService.create).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      dto,
      {
        currency: 'DZD',
        checkoutIdempotency: {
          keyHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          requestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        },
      },
    );
    const serializedContext = JSON.stringify(ordersService.create.mock.calls[0][3]);
    expect(serializedContext).not.toContain('raw-order-key');
  });

  it('produces stable hashes for an equivalent retry', async () => {
    await controller.create('tenant-1', 'user-1', 'same-key', dto);
    await controller.create('tenant-1', 'user-1', 'same-key', {
      ...dto,
      items: [...dto.items],
    });

    expect(ordersService.create.mock.calls[1][3].checkoutIdempotency)
      .toEqual(ordersService.create.mock.calls[0][3].checkoutIdempotency);
  });

  it('scopes the request hash across stores and rejects payload equivalence assumptions', async () => {
    await controller.create('tenant-1', 'user-1', 'same-key', dto);
    await controller.create('tenant-1', 'user-1', 'same-key', {
      ...dto,
      storeId: '44444444-4444-4444-8444-444444444444',
    });

    const first = ordersService.create.mock.calls[0][3].checkoutIdempotency;
    const second = ordersService.create.mock.calls[1][3].checkoutIdempotency;
    expect(second.keyHash).toBe(first.keyHash);
    expect(second.requestHash).not.toBe(first.requestHash);
  });
});
