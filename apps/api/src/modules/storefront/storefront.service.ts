import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductVisibility, StorageDriver } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { CheckoutService } from '../checkout/checkout.service';
import { CheckoutRequestDto } from '../checkout/dto/checkout-request.dto';
import { StorageService } from '../storage/storage.service';
import { StorefrontCatalogQueryDto, StorefrontCheckoutDto } from './dto/storefront.dto';
import { PublicStorefrontImage, PublicStorefrontStore, PublicStorefrontVariant } from './storefront.types';
import { StorefrontThemeService } from '../storefront-theme/storefront-theme.service';

const PUBLIC_PRODUCT_WHERE = {
  visibility: ProductVisibility.PUBLIC,
  deletedAt: null,
} as const;

@Injectable()
export class StorefrontService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly checkout: CheckoutService,
    private readonly algeriaCommercePack: AlgeriaCommercePackService,
    private readonly themes: StorefrontThemeService,
  ) {}

  private async resolveStore(publicStoreId: string) {
    const store = await this.prisma.store.findFirst({
      where: { id: publicStoreId, isActive: true, deletedAt: null },
      select: {
        id: true, tenantId: true, slug: true, name: true, description: true,
        logoUrl: true, settings: true,
      },
    });
    if (!store) throw new NotFoundException('Storefront unavailable');
    return store;
  }

  private safeUrl(value: unknown): string | null {
    if (typeof value !== 'string' || value.length > 2048) return null;
    if (value.startsWith('/')) return value;
    try {
      const parsed = new URL(value);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  private projectStore(store: Awaited<ReturnType<StorefrontService['resolveStore']>>): PublicStorefrontStore {
    const theme = this.themes.resolveForPublicStore(store);
    return {
      id: store.id,
      slug: store.slug,
      name: store.name,
      description: store.description,
      logoUrl: this.safeUrl(store.logoUrl),
      branding: {
        primaryColor: theme.tokens.brand.primary,
        accentColor: theme.tokens.brand.accent,
      },
      theme,
      currency: 'DZD',
      deliveryModes: ['HOME', 'STOP_DESK'],
    };
  }

  async getStore(publicStoreId: string): Promise<PublicStorefrontStore> {
    return this.projectStore(await this.resolveStore(publicStoreId));
  }

  listWilayas() {
    return this.algeriaCommercePack.listWilayas().map((wilaya) => ({
      id: wilaya.id,
      code: wilaya.code,
      codeString: wilaya.codeString,
      nameAr: wilaya.nameAr,
      nameFr: wilaya.nameFr,
    }));
  }

  private mediaUrl(media: {
    path: string;
    storageDriver: StorageDriver;
    variants: Array<{ variant: string; path: string }>;
    deletedAt?: Date | null;
  }): string | null {
    if (media.deletedAt) return null;
    const preferred = media.variants.find((variant) => variant.variant === 'medium')
      ?? media.variants.find((variant) => variant.variant === 'thumbnail');
    return this.safeUrl(this.storage.getUrl(preferred?.path ?? media.path, media.storageDriver));
  }

  private productImages(product: any): PublicStorefrontImage[] {
    const featured = product.featuredMedia && product.featuredMedia.tenantId === product.tenantId
      ? this.mediaUrl(product.featuredMedia)
      : null;
    const media: PublicStorefrontImage[] = featured
      ? [{ url: featured, alt: product.featuredMedia.altText || product.name }]
      : [];
    for (const link of product.productMedia ?? []) {
      if (link.media.id === product.featuredMedia?.id) continue;
      const url = this.mediaUrl(link.media);
      if (url) media.push({ url, alt: link.media.altText || product.name });
    }
    if (media.length > 0) return media;
    return (product.images ?? []).flatMap((image: any) => {
      const url = this.safeUrl(image.url);
      return url ? [{ url, alt: image.altText || product.name }] : [];
    });
  }

  private variants(variants: any[]): PublicStorefrontVariant[] {
    return variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      price: Number(variant.price),
      compareAtPrice: variant.compareAtPrice == null ? null : Number(variant.compareAtPrice),
      available: variant.inventory.some((entry: { available: number }) => entry.available > 0),
      attributes: variant.attributeValues.map((link: any) => ({
        attributeId: link.attributeValue.attribute.id,
        name: link.attributeValue.attribute.name,
        valueId: link.attributeValue.id,
        value: link.attributeValue.value,
        meta: link.attributeValue.meta,
      })).sort((left: any, right: any) => left.attributeId.localeCompare(right.attributeId)
        || left.valueId.localeCompare(right.valueId)),
    }));
  }

  private productSelect(tenantId: string, storeId: string, includeGallery: boolean) {
    return {
      id: true, tenantId: true, name: true, slug: true, description: true,
      metaTitle: true, metaDescription: true, canonicalUrl: true,
      ogTitle: true, ogDescription: true, ogImage: true, publishedAt: true,
      category: { select: { id: true, name: true, slug: true } },
      brand: { select: { id: true, name: true, slug: true } },
      featuredMedia: {
        select: {
          id: true, tenantId: true, path: true, storageDriver: true, altText: true, deletedAt: true,
          variants: { select: { variant: true, path: true } },
        },
      },
      ...(includeGallery ? { productMedia: {
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        take: 20,
        where: { media: { tenantId, deletedAt: null } },
        select: {
          media: {
            select: {
              id: true, path: true, storageDriver: true, altText: true, deletedAt: true,
              variants: { select: { variant: true, path: true } },
            },
          },
        },
      } } : {}),
      ...(includeGallery ? { images: {
        where: { tenantId },
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        take: 20,
        select: { url: true, altText: true },
      } } : {}),
      variants: {
        where: { tenantId, isActive: true },
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        select: {
          id: true, name: true, price: true, compareAtPrice: true,
          attributeValues: {
            select: {
              attributeValue: {
                select: {
                  id: true, value: true, meta: true,
                  attribute: { select: { id: true, name: true } },
                },
              },
            },
          },
          inventory: {
            where: { tenantId, warehouse: { tenantId, storeId, isActive: true, deletedAt: null } },
            select: { available: true },
          },
        },
      },
    } satisfies Prisma.ProductSelect;
  }

  async listProducts(publicStoreId: string, query: StorefrontCatalogQueryDto) {
    const store = await this.resolveStore(publicStoreId);
    const publicStore = this.projectStore(store);
    const configuredGrid = publicStore.theme.templates.HOME.sections.find(
      (section) => section.enabled && section.type === 'PRODUCT_GRID',
    );
    const configuredLimit = typeof configuredGrid?.settings.limit === 'number'
      ? configuredGrid.settings.limit
      : 12;
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? configuredLimit, configuredLimit);
    const q = query.q?.trim();
    const where: Prisma.ProductWhereInput = {
      ...PUBLIC_PRODUCT_WHERE,
      tenantId: store.tenantId,
      storeId: store.id,
      ...(q ? { OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ] } : {}),
      ...(query.category ? { category: { tenantId: store.tenantId, slug: query.category } } : {}),
      ...(query.collection ? {
        collections: { some: { collection: { tenantId: store.tenantId, slug: query.collection } } },
      } : {}),
    };
    const [products, total, categories, collections] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        select: this.productSelect(store.tenantId, store.id, false),
      }),
      this.prisma.product.count({ where }),
      this.prisma.category.findMany({
        where: { tenantId: store.tenantId, products: { some: { ...PUBLIC_PRODUCT_WHERE, storeId: store.id } } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, slug: true },
      }),
      this.prisma.collection.findMany({
        where: {
          tenantId: store.tenantId,
          products: { some: { product: { ...PUBLIC_PRODUCT_WHERE, storeId: store.id } } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, slug: true },
      }),
    ]);
    return {
      store: publicStore,
      items: products.map((product) => {
        const variants = this.variants(product.variants);
        const prices = variants.map((variant) => variant.price);
        return {
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description,
          category: product.category,
          brand: product.brand,
          image: this.productImages(product)[0] ?? null,
          priceFrom: prices.length ? Math.min(...prices) : null,
          currency: 'DZD',
          available: variants.some((variant) => variant.available),
        };
      }),
      filters: { categories, collections },
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProduct(publicStoreId: string, slug: string) {
    const store = await this.resolveStore(publicStoreId);
    if (!slug || slug.length > 160) throw new NotFoundException('Product unavailable');
    const product = await this.prisma.product.findFirst({
      where: { ...PUBLIC_PRODUCT_WHERE, tenantId: store.tenantId, storeId: store.id, slug },
      select: this.productSelect(store.tenantId, store.id, true),
    });
    if (!product) throw new NotFoundException('Product unavailable');
    const variants = this.variants(product.variants);
    return {
      store: this.projectStore(store),
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        category: product.category,
        brand: product.brand,
        images: this.productImages(product),
        variants,
        currency: 'DZD',
        available: variants.some((variant) => variant.available),
        seo: {
          title: product.metaTitle ?? product.name,
          description: product.metaDescription ?? product.description,
          canonicalUrl: this.safeUrl(product.canonicalUrl),
          ogTitle: product.ogTitle,
          ogDescription: product.ogDescription,
          ogImage: this.safeUrl(product.ogImage),
        },
      },
    };
  }

  async getSitemap(publicStoreId: string) {
    const store = await this.resolveStore(publicStoreId);
    const products = await this.prisma.product.findMany({
      where: { ...PUBLIC_PRODUCT_WHERE, tenantId: store.tenantId, storeId: store.id },
      take: 5000,
      orderBy: [{ slug: 'asc' }, { id: 'asc' }],
      select: { slug: true, updatedAt: true },
    });
    return {
      store: { id: store.id, updatedAt: products[0]?.updatedAt ?? null },
      products,
    };
  }

  async checkoutOrder(publicStoreId: string, idempotencyKey: string, input: StorefrontCheckoutDto) {
    const store = await this.resolveStore(publicStoreId);
    const dto: CheckoutRequestDto = {
      storeId: store.id,
      fullName: input.fullName,
      phone: input.phone,
      secondaryPhone: input.secondaryPhone,
      email: input.email,
      wilaya: input.wilaya,
      commune: input.commune,
      addressLine: input.addressLine,
      landmark: input.landmark,
      deliveryNotes: input.deliveryNotes,
      deliveryMode: input.deliveryMode,
      couponCode: input.couponCode,
      items: input.items,
      customerNote: input.customerNote,
    };
    const order = await this.checkout.processCheckout(store.tenantId, undefined, idempotencyKey, dto);
    if (!order?.id || !order?.orderNumber) {
      throw new BadRequestException('Order could not be completed safely');
    }
    return {
      orderReference: order.orderNumber,
      currency: order.currency,
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discountTotal),
      shippingTotal: Number(order.shippingCost),
      total: Number(order.total),
    };
  }
}
