import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { StorefrontCatalogQueryDto, StorefrontCheckoutDto } from './dto/storefront.dto';
import { StorefrontService } from './storefront.service';
import { defaultStorefrontTheme } from '../storefront-theme/storefront-theme.validation';

describe('StorefrontService', () => {
  const storeId = '11111111-1111-4111-8111-111111111111';
  const tenantId = 'tenant-1';
  const store = {
    id: storeId,
    tenantId,
    slug: 'demo',
    name: 'متجر التجربة',
    description: 'وصف آمن',
    logoUrl: 'https://cdn.example/logo.png',
    settings: { storefront: { primaryColor: '#123456', accentColor: 'javascript:bad' }, secret: 'hidden' },
  };
  const product = {
    id: 'product-1',
    tenantId,
    name: 'منتج',
    slug: 'product',
    description: 'وصف',
    metaTitle: null,
    metaDescription: null,
    canonicalUrl: null,
    ogTitle: null,
    ogDescription: null,
    ogImage: null,
    publishedAt: null,
    category: { id: 'cat-1', name: 'فئة', slug: 'category' },
    brand: null,
    featuredMedia: null,
    productMedia: [],
    images: [{ url: 'https://cdn.example/product.png', altText: null }],
    variants: [{
      id: 'variant-1',
      name: 'أساسي',
      price: 1200,
      compareAtPrice: null,
      inventory: [{ available: 4 }],
      attributeValues: [],
      costPrice: 50,
    }],
  };
  const prisma = {
    store: { findFirst: jest.fn() },
    product: { findMany: jest.fn(), count: jest.fn(), findFirst: jest.fn() },
    category: { findMany: jest.fn() },
    collection: { findMany: jest.fn() },
  };
  const storage = { getUrl: jest.fn((path: string) => `https://media.example/${path}`) };
  const checkout = { processCheckout: jest.fn() };
  const pack = new AlgeriaCommercePackService();
  const themes = { resolveForPublicStore: jest.fn((value) => defaultStorefrontTheme(value)) };
  const service = new StorefrontService(prisma as any, storage as any, checkout as any, pack, themes as any);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.store.findFirst.mockResolvedValue(store);
    prisma.product.findMany.mockResolvedValue([product]);
    prisma.product.count.mockResolvedValue(1);
    prisma.product.findFirst.mockResolvedValue(product);
    prisma.category.findMany.mockResolvedValue([product.category]);
    prisma.collection.findMany.mockResolvedValue([]);
    checkout.processCheckout.mockResolvedValue({
      id: 'order-1', orderNumber: 'ORD-STORE-001001', currency: 'DZD', subtotal: 1200,
      discountTotal: 0, shippingCost: 500, total: 1700, address: { customerPhone: 'secret' },
    });
  });

  it('resolves only one explicitly identified active store and does not expose tenant/settings', async () => {
    const result = await service.getStore(storeId);
    expect(prisma.store.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: storeId, isActive: true, deletedAt: null },
    }));
    expect(result).toEqual(expect.objectContaining({ id: storeId, name: store.name, currency: 'DZD' }));
    expect(result).not.toHaveProperty('tenantId');
    expect(result).not.toHaveProperty('settings');
    expect(result.theme.themeSchemaVersion).toBe(1);
  });

  it('allows only six-digit hex branding values and falls back safely', async () => {
    const result = await service.getStore(storeId);
    expect(result.branding).toEqual({ primaryColor: '#123456', accentColor: '#b45309' });
  });

  it('uses the same unavailable response for missing, inactive, or deleted stores', async () => {
    prisma.store.findFirst.mockResolvedValue(null);
    await expect(service.getStore(storeId)).rejects.toThrow(new NotFoundException('Storefront unavailable'));
  });

  it('lists only public products in the resolved tenant/store with bounded pagination', async () => {
    const result = await service.listProducts(storeId, { page: 2, limit: 12, q: 'منتج' });
    const call = prisma.product.findMany.mock.calls[0][0];
    expect(call.where).toEqual(expect.objectContaining({ tenantId, storeId, visibility: 'PUBLIC', deletedAt: null }));
    expect(call.skip).toBe(12);
    expect(call.take).toBe(12);
    expect(call.orderBy).toEqual([{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }]);
    expect(result.meta).toEqual({ total: 1, page: 2, limit: 12, totalPages: 1 });
  });

  it('uses the validated theme product-grid limit as the public catalog ceiling', async () => {
    const configuredTheme = defaultStorefrontTheme(store);
    const grid = configuredTheme.templates.HOME.sections.find((section) => section.type === 'PRODUCT_GRID')!;
    grid.settings.limit = 4;
    themes.resolveForPublicStore.mockReturnValueOnce(configuredTheme);
    await service.listProducts(storeId, { limit: 12 });
    expect(prisma.product.findMany.mock.calls[0][0].take).toBe(4);
  });

  it('scopes category and collection filters through the resolved tenant/store', async () => {
    await service.listProducts(storeId, { category: 'category', collection: 'summer' });
    expect(prisma.product.findMany.mock.calls[0][0].where).toEqual(expect.objectContaining({
      category: { tenantId, slug: 'category' },
      collections: { some: { collection: { tenantId, slug: 'summer' } } },
    }));
  });

  it('projects price and conservative availability without cost or inventory quantities', async () => {
    const result = await service.listProducts(storeId, {});
    expect(result.items[0]).toEqual(expect.objectContaining({ priceFrom: 1200, available: true }));
    expect(result.items[0]).not.toHaveProperty('costPrice');
    expect(result.items[0]).not.toHaveProperty('inventory');
    const selection = prisma.product.findMany.mock.calls[0][0].select;
    expect(selection.variants.select.inventory.where).toEqual({
      tenantId,
      warehouse: { tenantId, storeId, isActive: true, deletedAt: null },
    });
    expect(selection.featuredMedia).toBeDefined();
    expect(selection.productMedia).toBeUndefined();
    expect(selection.images).toBeUndefined();
  });

  it('fails closed when a product slug is absent from the resolved store', async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.getProduct(storeId, 'missing')).rejects.toThrow('Product unavailable');
    expect(prisma.product.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId, storeId, slug: 'missing', visibility: 'PUBLIC' }),
    }));
  });

  it('returns product variants without SKU, barcode, cost, or stock counts', async () => {
    const result = await service.getProduct(storeId, 'product');
    expect(result.product.variants[0]).toEqual(expect.objectContaining({ id: 'variant-1', available: true, price: 1200 }));
    expect(result.product.variants[0]).not.toHaveProperty('sku');
    expect(result.product.variants[0]).not.toHaveProperty('costPrice');
    expect(result.product.variants[0]).not.toHaveProperty('inventory');
  });

  it('places the scoped featured image first and keeps the detail gallery bounded', async () => {
    prisma.product.findFirst.mockResolvedValue({
      ...product,
      featuredMedia: {
        id: 'media-primary', tenantId, path: 'primary.webp', storageDriver: 'LOCAL', altText: 'الرئيسية',
        deletedAt: null, variants: [],
      },
      productMedia: [
        { media: { id: 'media-other', path: 'other.webp', storageDriver: 'LOCAL', altText: 'إضافية', deletedAt: null, variants: [] } },
        { media: { id: 'media-primary', path: 'primary.webp', storageDriver: 'LOCAL', altText: 'الرئيسية', deletedAt: null, variants: [] } },
      ],
      images: [],
    });
    const result = await service.getProduct(storeId, 'product');
    expect(result.product.images.map((image) => image.alt)).toEqual(['الرئيسية', 'إضافية']);
    const selection = prisma.product.findFirst.mock.calls[0][0].select;
    expect(selection.productMedia.take).toBe(20);
    expect(selection.productMedia.where).toEqual({ media: { tenantId, deletedAt: null } });
  });

  it('derives tenant/store server-side for anonymous checkout and returns a safe receipt only', async () => {
    const input = {
      fullName: 'Amina', phone: '0555123456', wilaya: '16', commune: 'Alger Centre',
      addressLine: '10 Rue', deliveryMode: 'HOME' as const, couponCode: ' summer ',
      items: [{ productId: '22222222-2222-4222-8222-222222222222', productVariantId: '33333333-3333-4333-8333-333333333333', quantity: 1 }],
    };
    const result = await service.checkoutOrder(storeId, 'idem-1', input);
    expect(checkout.processCheckout).toHaveBeenCalledWith(
      tenantId,
      undefined,
      'idem-1',
      expect.objectContaining({ storeId, couponCode: ' summer ' }),
    );
    expect(result).toEqual({
      orderReference: 'ORD-STORE-001001', currency: 'DZD',
      subtotal: 1200, discountTotal: 0, shippingTotal: 500, total: 1700,
    });
    expect(result).not.toHaveProperty('address');
    expect(result).not.toHaveProperty('customer');
  });

  it('exposes all canonical Wilaya options without fabricating communes', () => {
    const wilayas = service.listWilayas();
    expect(wilayas).toHaveLength(58);
    expect(wilayas[0]).toEqual(expect.objectContaining({ code: 1, nameAr: expect.any(String), nameFr: expect.any(String) }));
    expect(wilayas[0]).not.toHaveProperty('communes');
  });

  it('provides a bounded deterministic public-product sitemap projection', async () => {
    prisma.product.findMany.mockResolvedValue([{ slug: 'product', updatedAt: new Date('2026-08-20T00:00:00Z') }]);
    const result = await service.getSitemap(storeId);
    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId, storeId, visibility: 'PUBLIC', deletedAt: null }),
      take: 5000,
      orderBy: [{ slug: 'asc' }, { id: 'asc' }],
      select: { slug: true, updatedAt: true },
    }));
    expect(result.products).toHaveLength(1);
  });
});

describe('Storefront DTO security boundary', () => {
  const checkout = {
    fullName: 'Amina', phone: '0555123456', wilaya: '16', commune: 'Alger', addressLine: '10 Rue',
    deliveryMode: 'HOME',
    items: [{ productId: '22222222-2222-4222-8222-222222222222', productVariantId: '33333333-3333-4333-8333-333333333333', quantity: 1 }],
  };

  it('rejects browser authority over store, tenant, prices, totals, and state', async () => {
    const errors = await validate(plainToInstance(StorefrontCheckoutDto, {
      ...checkout, storeId: 'attack', tenantId: 'attack', shippingTotal: 0, total: 1,
      status: 'DELIVERED', items: [{ ...checkout.items[0], unitPrice: 1 }],
    }), { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining([
      'storeId', 'tenantId', 'shippingTotal', 'total', 'status', 'items',
    ]));
  });

  it('rejects legacy OFFICE and invalid cart quantities', async () => {
    const modeErrors = await validate(plainToInstance(StorefrontCheckoutDto, { ...checkout, deliveryMode: 'OFFICE' }));
    const quantityErrors = await validate(plainToInstance(StorefrontCheckoutDto, {
      ...checkout, items: [{ ...checkout.items[0], quantity: 0 }],
    }));
    expect(modeErrors.some((error) => error.property === 'deliveryMode')).toBe(true);
    expect(quantityErrors.some((error) => error.property === 'items')).toBe(true);
  });

  it('bounds public catalog pagination', async () => {
    const errors = await validate(plainToInstance(StorefrontCatalogQueryDto, { page: 1, limit: 1000 }));
    expect(errors.some((error) => error.property === 'limit')).toBe(true);
  });
});
