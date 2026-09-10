import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProductVisibility } from '@prisma/client';
import { ProductsService } from './products.service';

describe('ProductsService explicit store scope', () => {
  let prisma: any;
  let mediaService: any;
  let service: ProductsService;

  const product = (overrides: Record<string, unknown> = {}) => ({
    id: 'product-1',
    tenantId: 'tenant-1',
    storeId: 'store-1',
    featuredMediaId: null,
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
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      productVariant: { findFirst: jest.fn().mockResolvedValue(null) },
      media: { findMany: jest.fn() },
      productMedia: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'link-1' }),
        createMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(async (input: any) => typeof input === 'function' ? input(prisma) : Promise.all(input)),
    };
    mediaService = {
      create: jest.fn().mockResolvedValue({
        id: 'media-1', tenantId: 'tenant-1', path: 'tenant-1/media-1/original.webp',
        storageDriver: 'LOCAL', altText: 'واجهة المنتج', variants: [],
      }),
      deleteUnreferencedForTenant: jest.fn(),
    };
    service = new ProductsService(
      prisma,
      { logAction: jest.fn() } as any,
      { getUrl: jest.fn((path: string) => `http://localhost/${path}`) } as any,
      mediaService,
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

  it('uploads through a scoped product and makes the first image primary', async () => {
    prisma.product.findFirst.mockResolvedValue(product());
    const result = await service.uploadMedia(
      'tenant-1',
      'store-1',
      'user-1',
      'product-1',
      Buffer.from('image'),
      '../unsafe-name.png',
      'واجهة المنتج',
    );
    expect(mediaService.create).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: 'tenant-1',
      originalName: '../unsafe-name.png',
      deduplicate: false,
    }));
    expect(prisma.productMedia.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { productId: 'product-1', mediaId: 'media-1', position: 0 },
    }));
    expect(prisma.product.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'product-1', tenantId: 'tenant-1', storeId: 'store-1', featuredMediaId: null,
      }),
      data: { featuredMediaId: 'media-1' },
    }));
    expect(result).toEqual(expect.objectContaining({
      id: 'media-1', productMediaId: 'link-1', isPrimary: true, position: 0,
    }));
  });

  it('rejects upload when the product is outside the selected store', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.uploadMedia(
      'tenant-1', 'store-2', 'user-1', 'product-1', Buffer.from('image'), 'image.png',
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(mediaService.create).not.toHaveBeenCalled();
  });

  it('rejects a foreign or cross-store media asset before attach', async () => {
    prisma.product.findFirst.mockResolvedValue(product());
    prisma.media.findMany.mockResolvedValue([]);
    await expect(service.attachMedia(
      'tenant-1', 'store-1', 'user-1', 'product-1', { mediaIds: ['22222222-2222-4222-8222-222222222222'] },
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.productMedia.createMany).not.toHaveBeenCalled();
    expect(prisma.media.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-1',
        products: { some: { product: { tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null } } },
        NOT: { products: { some: { product: { storeId: { not: 'store-1' } } } } },
      }),
    }));
  });

  it('rejects reorder IDs not attached to the scoped product', async () => {
    prisma.product.findFirst.mockResolvedValue(product());
    prisma.productMedia.findMany.mockResolvedValue([{ mediaId: 'media-1', position: 0 }]);
    await expect(service.reorderMedia(
      'tenant-1', 'store-1', 'user-1', 'product-1', { mediaIds: ['22222222-2222-4222-8222-222222222222'] },
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.productMedia.update).not.toHaveBeenCalled();
  });

  it('rejects detach when the association is not on the scoped product', async () => {
    prisma.product.findFirst.mockResolvedValue(product());
    prisma.productMedia.findFirst.mockResolvedValue(null);
    await expect(service.detachMedia(
      'tenant-1', 'store-1', 'user-1', 'product-1', '22222222-2222-4222-8222-222222222222',
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.productMedia.delete).not.toHaveBeenCalled();
  });

  it('sets exactly one featured media field only after verifying the scoped attachment', async () => {
    prisma.product.findFirst.mockResolvedValue(product());
    prisma.productMedia.findFirst.mockResolvedValue({ id: 'link-1', productId: 'product-1', mediaId: 'media-1' });
    await service.setFeaturedMedia(
      'tenant-1', 'store-1', 'user-1', 'product-1', { mediaId: 'media-1' },
    );
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 'product-1', tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
      data: { featuredMediaId: 'media-1' },
    });
  });

  it('detaches without deleting the asset, clears primary, and normalizes remaining positions', async () => {
    prisma.product.findFirst.mockResolvedValue(product({ featuredMediaId: 'media-1' }));
    prisma.productMedia.findFirst.mockResolvedValue({ id: 'link-1', productId: 'product-1', mediaId: 'media-1' });
    prisma.productMedia.findMany.mockResolvedValue([{ mediaId: 'media-2', position: 4 }]);
    await service.detachMedia('tenant-1', 'store-1', 'user-1', 'product-1', 'media-1');
    expect(prisma.productMedia.delete).toHaveBeenCalledWith({
      where: { productId_mediaId: { productId: 'product-1', mediaId: 'media-1' } },
    });
    expect(prisma.product.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ featuredMediaId: 'media-1', storeId: 'store-1', tenantId: 'tenant-1' }),
      data: { featuredMediaId: null },
    }));
    expect(prisma.productMedia.update).toHaveBeenCalledWith({
      where: { productId_mediaId: { productId: 'product-1', mediaId: 'media-2' } },
      data: { position: 0 },
    });
    expect(mediaService.deleteUnreferencedForTenant).not.toHaveBeenCalled();
  });
});
