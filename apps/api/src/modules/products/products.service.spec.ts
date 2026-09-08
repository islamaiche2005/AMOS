import { NotFoundException } from '@nestjs/common';
import { ProductVisibility } from '@prisma/client';
import { ProductsService } from './products.service';

describe('ProductsService explicit store scope', () => {
  let prisma: any;
  let service: ProductsService;

  const product = (overrides: Record<string, unknown> = {}) => ({
    id: 'product-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    store: { id: 'store-1', name: 'Store One', slug: 'store-one' },
    name: 'قميص',
    slug: 'shirt',
    description: null,
    visibility: ProductVisibility.DRAFT,
    publishedAt: null,
    metadata: { trackInventory: true },
    featuredMedia: null,
    productMedia: [],
    images: [],
    variants: [{
      id: 'variant-1',
      name: null,
      sku: 'SKU-1',
      barcode: null,
      color: null,
      size: null,
      price: 1500,
      compareAtPrice: null,
      costPrice: null,
      weight: null,
      isActive: true,
      position: 0,
      inventory: [],
    }],
    createdAt: new Date('2026-09-01T00:00:00Z'),
    updatedAt: new Date('2026-09-01T00:00:00Z'),
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: 'store-1', name: 'Store One' }) },
      product: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue(product()),
        update: jest.fn().mockResolvedValue(product()),
      },
      productVariant: { findFirst: jest.fn().mockResolvedValue(null) },
      media: { findMany: jest.fn() },
      productMedia: { findMany: jest.fn(), findFirst: jest.fn(), createMany: jest.fn() },
      $transaction: jest.fn(),
    };
    service = new ProductsService(
      prisma,
      { logAction: jest.fn() } as any,
      { getUrl: jest.fn((path: string) => `http://localhost/${path}`) } as any,
    );
  });

  it('creates in the explicit store without discovering a warehouse', async () => {
    await service.create('tenant-1', 'store-1', 'user-1', {
      name: 'قميص',
      price: 1500,
      sku: 'SKU-1',
    });
    expect(prisma.product.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1' }),
    }));
    expect(prisma.warehouse).toBeUndefined();
  });

  it('fails closed for an inaccessible or cross-tenant store', async () => {
    prisma.store.findFirst.mockResolvedValue(null);
    await expect(service.create('tenant-1', 'store-x', 'user-1', {
      name: 'قميص',
      price: 1500,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('scopes bounded product lists to tenant and store', async () => {
    const result = await service.findAll('tenant-1', 'store-1', { page: 2, limit: 20 });
    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-1', storeId: 'store-1' }),
      skip: 20,
      take: 20,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    }));
    expect(result.items).toEqual([]);
  });

  it('rejects product detail outside the selected store', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.findOne('tenant-1', 'store-2', 'product-1'))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.product.findFirst).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'product-1', tenantId: 'tenant-1', storeId: 'store-2' }),
    }));
  });

  it('rejects product update outside the selected store', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.update('tenant-1', 'store-2', 'user-1', 'product-1', { name: 'Other' }))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('publishes new products using the existing visibility semantics', async () => {
    await service.create('tenant-1', 'store-1', 'user-1', {
      name: 'قميص',
      price: 1500,
      status: 'ACTIVE' as any,
    });
    expect(prisma.product.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ visibility: ProductVisibility.PUBLIC, publishedAt: expect.any(Date) }),
    }));
  });

  it('uses a Unicode-safe Arabic slug instead of an empty value', async () => {
    await service.create('tenant-1', 'store-1', 'user-1', { name: 'قميص أسود', price: 1500 });
    expect(prisma.product.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ slug: 'قميص-أسود' }),
    }));
  });
});
