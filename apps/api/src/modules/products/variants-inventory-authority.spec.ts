import { BadRequestException } from '@nestjs/common';
import { VariantsService } from './variants.service';

describe('VariantsService inventory authority', () => {
  let prisma: any;
  let audit: any;
  let service: VariantsService;

  const variant = (inventory: any[] = []) => ({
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
    inventory,
  });

  beforeEach(() => {
    prisma = {
      product: { findFirst: jest.fn().mockResolvedValue({ id: 'product-1', storeId: 'store-1' }) },
      productVariant: {
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue(variant()),
        update: jest.fn().mockResolvedValue(variant()),
      },
      inventory: { create: jest.fn(), update: jest.fn(), findFirst: jest.fn() },
      warehouse: { findFirst: jest.fn(), create: jest.fn() },
      $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prisma)),
    };
    audit = { logAction: jest.fn() };
    service = new VariantsService(prisma, audit);
  });

  it('rejects client-authored initial stock instead of selecting a fallback warehouse', async () => {
    await expect(service.create('tenant-1', 'user-1', 'product-1', {
      stockQuantity: 5,
      reservedQuantity: 0,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
    expect(prisma.inventory.create).not.toHaveBeenCalled();
  });

  it('creates a zero-stock catalog variant without inventing an inventory location', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(variant());
    await service.create('tenant-1', 'user-1', 'product-1', {
      stockQuantity: 0,
      reservedQuantity: 0,
    });
    expect(prisma.productVariant.create).toHaveBeenCalled();
    expect(prisma.inventory.create).not.toHaveBeenCalled();
    expect(prisma.warehouse.findFirst).not.toHaveBeenCalled();
  });

  it('rejects stock mutation through a product variant update', async () => {
    prisma.productVariant.findFirst.mockResolvedValue(variant([
      { onHand: 10, reserved: 3 },
    ]));
    await expect(service.update('tenant-1', 'user-1', 'product-1', 'variant-1', {
      stockQuantity: 9,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.inventory.update).not.toHaveBeenCalled();
  });

  it('accepts an unchanged legacy stock projection while updating catalog fields only', async () => {
    prisma.productVariant.findFirst
      .mockResolvedValueOnce(variant([{ onHand: 10, reserved: 3 }]))
      .mockResolvedValueOnce(variant([{ onHand: 10, reserved: 3 }]));
    await service.update('tenant-1', 'user-1', 'product-1', 'variant-1', {
      name: 'Black / Large',
      stockQuantity: 10,
      reservedQuantity: 3,
    });
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 'variant-1' },
      data: { name: 'Black / Large' },
    });
    expect(prisma.inventory.update).not.toHaveBeenCalled();
  });
});
