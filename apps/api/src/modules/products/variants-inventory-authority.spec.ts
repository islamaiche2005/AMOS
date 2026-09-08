import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { VariantsService } from './variants.service';

describe('VariantsService store and inventory authority', () => {
  let prisma: any;
  let service: VariantsService;

  const variant = (overrides: Record<string, unknown> = {}) => ({
    id: 'variant-1',
    tenantId: 'tenant-1',
    productId: 'product-1',
    name: 'Black / L',
    sku: 'SKU-1',
    barcode: null,
    color: 'Black',
    size: 'L',
    price: 100,
    weight: null,
    isActive: true,
    position: 0,
    inventory: [],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      product: { findFirst: jest.fn().mockResolvedValue({ id: 'product-1', storeId: 'store-1' }) },
      productVariant: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(variant()),
        update: jest.fn().mockResolvedValue(variant()),
        count: jest.fn().mockResolvedValue(2),
      },
      inventory: { create: jest.fn(), update: jest.fn() },
      warehouse: { findFirst: jest.fn(), create: jest.fn() },
    };
    prisma.$transaction = jest.fn(async (callback: (tx: any) => unknown) => callback(prisma));
    service = new VariantsService(prisma, { logAction: jest.fn() } as any);
  });

  it('rejects client-authored stock without selecting a warehouse', async () => {
    await expect(service.create('tenant-1', 'store-1', 'user-1', 'product-1', {
      stockQuantity: 5,
      reservedQuantity: 0,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
    expect(prisma.inventory.create).not.toHaveBeenCalled();
  });

  it('creates catalog data without inventory or warehouse fallback', async () => {
    prisma.productVariant.findFirst.mockResolvedValueOnce(variant());
    await service.create('tenant-1', 'store-1', 'user-1', 'product-1', {
      name: 'Black / L',
      color: 'Black',
      size: 'L',
      stockQuantity: 0,
      reservedQuantity: 0,
    });
    expect(prisma.productVariant.create).toHaveBeenCalled();
    expect(prisma.inventory.create).not.toHaveBeenCalled();
    expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a product outside the explicit store scope', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.create('tenant-1', 'store-2', 'user-1', 'product-1', {
      stockQuantity: 0,
      reservedQuantity: 0,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.product.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-2' }),
    }));
  });

  it('rejects a duplicate normalized combination', async () => {
    prisma.productVariant.findMany.mockResolvedValue([
      { id: 'other', name: ' black / l ', color: 'BLACK', size: 'l' },
    ]);
    await expect(service.create('tenant-1', 'store-1', 'user-1', 'product-1', {
      name: 'Black / L',
      color: 'black',
      size: 'L',
      stockQuantity: 0,
      reservedQuantity: 0,
    })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.productVariant.create).not.toHaveBeenCalled();
  });

  it('rejects stock mutation through variant update', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(
      variant({ inventory: [{ onHand: 10, reserved: 3 }] }),
    );
    await expect(service.update('tenant-1', 'store-1', 'user-1', 'product-1', 'variant-1', {
      stockQuantity: 9,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.inventory.update).not.toHaveBeenCalled();
  });
});
