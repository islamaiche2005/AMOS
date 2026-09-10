import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductVisibility, StorageDriver } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { MediaService } from '../media/media.service';
import { AttachProductMediaDto } from './dto/attach-product-media.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductDto } from './dto/query-product.dto';
import { ReorderProductMediaDto } from './dto/reorder-product-media.dto';
import { SetFeaturedMediaDto } from './dto/set-featured-media.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  private static readonly MAX_PRODUCT_MEDIA = 20;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly storage: StorageService,
    private readonly mediaService: MediaService,
  ) {}

  private mapStatusToVisibility(status?: string): ProductVisibility {
    if (status === 'ACTIVE') return ProductVisibility.PUBLIC;
    if (status === 'ARCHIVED') return ProductVisibility.ARCHIVED;
    return ProductVisibility.DRAFT;
  }

  private mapVisibilityToStatus(visibility: ProductVisibility): string {
    if (visibility === ProductVisibility.PUBLIC) return 'ACTIVE';
    if (visibility === ProductVisibility.ARCHIVED) return 'ARCHIVED';
    return 'DRAFT';
  }

  private generateSlug(name: string): string {
    return name
      .normalize('NFKC')
      .toLocaleLowerCase('ar')
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'product';
  }

  private normalizeOptional(value?: string | null): string | null | undefined {
    if (value === undefined) return undefined;
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private async assertStore(client: any, tenantId: string, storeId: string) {
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, isActive: true, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!store) throw new NotFoundException('Store not found in tenant scope');
    return store;
  }

  private async ensureUniqueSlug(storeId: string, slug: string, excludeProductId?: string) {
    let currentSlug = slug;
    let counter = 1;
    while (true) {
      const existing = await this.prisma.product.findFirst({
        where: {
          storeId,
          slug: currentSlug,
          deletedAt: null,
          ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
        },
        select: { id: true },
      });
      if (!existing) return currentSlug;
      currentSlug = `${slug}-${counter}`;
      counter += 1;
    }
  }

  private productInclude(tenantId: string, storeId: string) {
    return {
      store: { select: { id: true, name: true, slug: true } },
      featuredMedia: {
        select: {
          id: true, tenantId: true, path: true, storageDriver: true, altText: true, deletedAt: true,
          variants: { select: { variant: true, path: true } },
        },
      },
      productMedia: {
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        take: ProductsService.MAX_PRODUCT_MEDIA,
        where: { media: { tenantId, deletedAt: null } },
        select: {
          position: true,
          media: {
            select: {
              id: true, tenantId: true, path: true, storageDriver: true, altText: true,
              variants: { select: { variant: true, path: true } },
            },
          },
        },
      },
      images: {
        where: { tenantId },
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        take: ProductsService.MAX_PRODUCT_MEDIA,
        select: { id: true, url: true, altText: true, position: true },
      },
      variants: {
        where: { tenantId },
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        include: {
          inventory: {
            where: { tenantId, warehouse: { tenantId, storeId, deletedAt: null } },
            select: {
              id: true, onHand: true, available: true, reserved: true,
              allocated: true, damaged: true, status: true,
              warehouse: {
                select: { id: true, name: true, code: true, isActive: true, operationalStatus: true },
              },
            },
          },
        },
      },
    } satisfies Prisma.ProductInclude;
  }

  private productListInclude(tenantId: string, storeId: string) {
    return {
      store: { select: { id: true, name: true, slug: true } },
      featuredMedia: {
        select: {
          id: true, tenantId: true, path: true, storageDriver: true, altText: true, deletedAt: true,
          variants: { select: { variant: true, path: true } },
        },
      },
      variants: {
        where: { tenantId },
        orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
        include: {
          inventory: {
            where: { tenantId, warehouse: { tenantId, storeId, deletedAt: null } },
            select: {
              id: true, onHand: true, available: true, reserved: true,
              allocated: true, damaged: true, status: true,
              warehouse: {
                select: { id: true, name: true, code: true, isActive: true, operationalStatus: true },
              },
            },
          },
        },
      },
    } satisfies Prisma.ProductInclude;
  }

  async create(tenantId: string, storeId: string, userId: string, dto: CreateProductDto) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const baseSlug = this.generateSlug(dto.slug || dto.name);
    const uniqueSlug = await this.ensureUniqueSlug(storeId, baseSlug);
    await this.assertSkuAndBarcodeAvailable(tenantId, dto.sku, dto.barcode);
    const visibility = this.mapStatusToVisibility(dto.status);
    const product = await this.prisma.product.create({
      data: {
        tenantId,
        storeId,
        name: dto.name.trim(),
        slug: uniqueSlug,
        description: this.normalizeOptional(dto.description),
        visibility,
        publishedAt: visibility === ProductVisibility.PUBLIC ? new Date() : null,
        metadata: {
          shortDescription: this.normalizeOptional(dto.shortDescription) ?? null,
          trackInventory: dto.trackInventory ?? true,
        },
        variants: {
          create: {
            tenantId,
            name: null,
            sku: this.normalizeOptional(dto.sku),
            barcode: this.normalizeOptional(dto.barcode),
            price: dto.price,
            compareAtPrice: dto.compareAtPrice,
            costPrice: dto.costPrice,
            weight: dto.weight,
          },
        },
      },
      include: this.productInclude(tenantId, storeId),
    });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.create',
      entityType: 'Product', entityId: product.id, after: this.mapProduct(product),
    });
    return this.mapProduct(product);
  }

  async findAll(tenantId: string, storeId: string, query: QueryProductDto) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = (query.search ?? query.q)?.trim();
    const where: Prisma.ProductWhereInput = {
      tenantId,
      storeId,
      deletedAt: null,
      ...(query.status ? { visibility: this.mapStatusToVisibility(query.status) } : {}),
      ...(search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { slug: { contains: search, mode: 'insensitive' } },
          { variants: { some: { sku: { contains: search, mode: 'insensitive' } } } },
          { variants: { some: { barcode: { contains: search, mode: 'insensitive' } } } },
        ],
      } : {}),
    };
    const orderField = ['name', 'updatedAt', 'createdAt'].includes(query.sort ?? '')
      ? (query.sort as 'name' | 'updatedAt' | 'createdAt')
      : 'createdAt';
    const direction = query.dir ?? 'desc';
    const statusWhere = { tenantId, storeId, deletedAt: null };

    const [products, total, active, draft, archived, lowStock] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ [orderField]: direction }, { id: 'asc' }],
        include: this.productListInclude(tenantId, storeId),
      }),
      this.prisma.product.count({ where }),
      this.prisma.product.count({ where: { ...statusWhere, visibility: ProductVisibility.PUBLIC } }),
      this.prisma.product.count({ where: { ...statusWhere, visibility: ProductVisibility.DRAFT } }),
      this.prisma.product.count({ where: { ...statusWhere, visibility: ProductVisibility.ARCHIVED } }),
      this.prisma.product.count({
        where: {
          ...statusWhere,
          variants: {
            some: {
              tenantId,
              inventory: {
                some: {
                  tenantId,
                  status: { in: ['LOW_STOCK', 'OUT_OF_STOCK'] },
                  warehouse: { tenantId, storeId, deletedAt: null, isActive: true },
                },
              },
            },
          },
        },
      }),
    ]);
    return {
      items: products.map((product) => this.mapProduct(product)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      summary: { total, active, draft, archived, lowStock },
    };
  }

  async findOne(tenantId: string, storeId: string, id: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, storeId, deletedAt: null },
      include: this.productInclude(tenantId, storeId),
    });
    if (!product) throw new NotFoundException('Product not found in store scope');
    return this.mapProduct(product);
  }

  async update(tenantId: string, storeId: string, userId: string, id: string, dto: UpdateProductDto) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, storeId, deletedAt: null },
      include: this.productInclude(tenantId, storeId),
    });
    if (!product) throw new NotFoundException('Product not found in store scope');
    const defaultVariant = product.variants[0];
    await this.assertSkuAndBarcodeAvailable(tenantId, dto.sku, dto.barcode, defaultVariant?.id);
    const newSlug = dto.slug
      ? await this.ensureUniqueSlug(storeId, this.generateSlug(dto.slug), id)
      : undefined;
    const metadata: Record<string, Prisma.InputJsonValue | null> = {
      ...((product.metadata as Record<string, Prisma.InputJsonValue | null> | null) ?? {}),
    };
    if (dto.shortDescription !== undefined) metadata.shortDescription = this.normalizeOptional(dto.shortDescription) ?? null;
    if (dto.trackInventory !== undefined) metadata.trackInventory = dto.trackInventory;
    const visibility = dto.status ? this.mapStatusToVisibility(dto.status) : undefined;
    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug: newSlug,
        description: this.normalizeOptional(dto.description),
        visibility,
        ...(visibility === ProductVisibility.PUBLIC && product.visibility !== ProductVisibility.PUBLIC
          ? { publishedAt: new Date() }
          : {}),
        metadata: metadata as Prisma.InputJsonObject,
        ...(defaultVariant ? {
          variants: {
            update: {
              where: { id: defaultVariant.id },
              data: {
                sku: this.normalizeOptional(dto.sku),
                barcode: this.normalizeOptional(dto.barcode),
                price: dto.price,
                compareAtPrice: dto.compareAtPrice,
                costPrice: dto.costPrice,
                weight: dto.weight,
              },
            },
          },
        } : {}),
      },
      include: this.productInclude(tenantId, storeId),
    });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.update',
      entityType: 'Product', entityId: product.id,
      before: this.mapProduct(product), after: this.mapProduct(updated),
    });
    return this.mapProduct(updated);
  }

  async remove(tenantId: string, storeId: string, userId: string, id: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const product = await this.prisma.product.findFirst({ where: { id, tenantId, storeId, deletedAt: null } });
    if (!product) throw new NotFoundException('Product not found in store scope');
    await this.prisma.product.update({
      where: { id }, data: { visibility: ProductVisibility.ARCHIVED, deletedAt: new Date() },
    });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.archive',
      entityType: 'Product', entityId: product.id, before: product,
    });
    return { success: true };
  }

  async uploadMedia(
    tenantId: string,
    storeId: string,
    userId: string,
    id: string,
    buffer: Buffer,
    originalName: string,
    altText?: string,
  ) {
    const product = await this.findScopedProduct(tenantId, storeId, id);
    const attachedCount = await this.prisma.productMedia.count({ where: { productId: id } });
    if (attachedCount >= ProductsService.MAX_PRODUCT_MEDIA) {
      throw new BadRequestException(`A product can have at most ${ProductsService.MAX_PRODUCT_MEDIA} images`);
    }

    const media = await this.mediaService.create({
      tenantId,
      buffer,
      originalName,
      altText: this.normalizeOptional(altText) ?? undefined,
      deduplicate: false,
    });

    let association: { id: string; position: number; isPrimary: boolean };
    try {
      association = await this.prisma.$transaction(async (tx) => {
        const scopedProduct = await tx.product.findFirst({
          where: { id, tenantId, storeId, deletedAt: null },
          select: { id: true, featuredMediaId: true },
        });
        if (!scopedProduct) throw new NotFoundException('Product not found in store scope');

        const last = await tx.productMedia.findFirst({
          where: { productId: id },
          orderBy: [{ position: 'desc' }, { id: 'desc' }],
          select: { position: true },
        });
        const position = (last?.position ?? -1) + 1;
        const link = await tx.productMedia.create({
          data: { productId: id, mediaId: media.id, position },
          select: { id: true },
        });
        const primaryUpdate = scopedProduct.featuredMediaId === null
          ? await tx.product.updateMany({
            where: { id, tenantId, storeId, deletedAt: null, featuredMediaId: null },
            data: { featuredMediaId: media.id },
          })
          : { count: 0 };
        return { id: link.id, position, isPrimary: primaryUpdate.count === 1 };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      await this.mediaService.deleteUnreferencedForTenant(tenantId, media.id).catch(() => undefined);
      throw error;
    }

    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.upload_media',
      entityType: 'Product', entityId: product.id,
      metadata: { mediaId: media.id, productMediaId: association.id, position: association.position },
    });
    return {
      id: media.id,
      productMediaId: association.id,
      url: this.mediaUrl(media),
      altText: media.altText ?? product.name,
      position: association.position,
      isPrimary: association.isPrimary,
      storageDriver: media.storageDriver,
    };
  }

  async attachMedia(tenantId: string, storeId: string, userId: string, id: string, dto: AttachProductMediaDto) {
    const product = await this.findScopedProduct(tenantId, storeId, id);
    const requestedIds = [...new Set(dto.mediaIds)];
    const mediaList = await this.prisma.media.findMany({
      where: {
        id: { in: requestedIds },
        tenantId,
        deletedAt: null,
        products: {
          some: { product: { tenantId, storeId, deletedAt: null } },
        },
        NOT: {
          products: { some: { product: { storeId: { not: storeId } } } },
        },
      },
      select: { id: true },
    });
    if (mediaList.length !== requestedIds.length) {
      throw new BadRequestException('One or more media items are unavailable in this store scope');
    }
    const additions = await this.prisma.$transaction(async (tx) => {
      const current = await tx.productMedia.findMany({
        where: { productId: id },
        orderBy: [{ position: 'desc' }, { id: 'desc' }],
      });
      let position = (current[0]?.position ?? -1) + 1;
      const existingIds = new Set(current.map((item) => item.mediaId));
      const next = requestedIds
        .filter((mediaId) => !existingIds.has(mediaId))
        .map((mediaId) => ({ productId: id, mediaId, position: position++ }));
      if (current.length + next.length > ProductsService.MAX_PRODUCT_MEDIA) {
        throw new BadRequestException(`A product can have at most ${ProductsService.MAX_PRODUCT_MEDIA} images`);
      }
      if (next.length) {
        await tx.productMedia.createMany({ data: next, skipDuplicates: true });
        if (!product.featuredMediaId) {
          await tx.product.updateMany({
            where: { id, tenantId, storeId, deletedAt: null, featuredMediaId: null },
            data: { featuredMediaId: next[0].mediaId },
          });
        }
      }
      return next;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.attach_media',
      entityType: 'Product', entityId: product.id,
      metadata: { attachedCount: additions.length, mediaIds: additions.map((item) => item.mediaId) },
    });
    return { success: true, attachedCount: additions.length };
  }

  async setFeaturedMedia(tenantId: string, storeId: string, userId: string, id: string, dto: SetFeaturedMediaDto) {
    const product = await this.findScopedProduct(tenantId, storeId, id);
    await this.prisma.$transaction(async (tx) => {
      const link = await tx.productMedia.findFirst({
        where: { productId: id, mediaId: dto.mediaId, media: { tenantId, deletedAt: null } },
      });
      if (!link) throw new BadRequestException('Media must be attached to this product first');
      const updated = await tx.product.updateMany({
        where: { id, tenantId, storeId, deletedAt: null },
        data: { featuredMediaId: dto.mediaId },
      });
      if (updated.count !== 1) throw new NotFoundException('Product not found in store scope');
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.set_featured_media',
      entityType: 'Product', entityId: product.id, metadata: { featuredMediaId: dto.mediaId },
    });
    return { success: true };
  }

  async reorderMedia(tenantId: string, storeId: string, userId: string, id: string, dto: ReorderProductMediaDto) {
    const product = await this.findScopedProduct(tenantId, storeId, id);
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.productMedia.findMany({ where: { productId: id } });
      const submitted = new Set(dto.mediaIds);
      if (submitted.size !== dto.mediaIds.length || current.length !== dto.mediaIds.length) {
        throw new BadRequestException('Reorder list must contain each attached media ID exactly once');
      }
      const currentIds = new Set(current.map((item) => item.mediaId));
      if (dto.mediaIds.some((mediaId) => !currentIds.has(mediaId))) {
        throw new BadRequestException('Reorder list contains media not attached to this product');
      }
      for (const [position, mediaId] of dto.mediaIds.entries()) {
        await tx.productMedia.update({
          where: { productId_mediaId: { productId: id, mediaId } },
          data: { position },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.reorder_media',
      entityType: 'Product', entityId: product.id,
    });
    return { success: true };
  }

  async detachMedia(tenantId: string, storeId: string, userId: string, id: string, mediaId: string) {
    const product = await this.findScopedProduct(tenantId, storeId, id);
    await this.prisma.$transaction(async (tx) => {
      const link = await tx.productMedia.findFirst({
        where: { productId: id, mediaId, media: { tenantId, deletedAt: null } },
      });
      if (!link) throw new NotFoundException('Media attachment not found on this product');
      await tx.productMedia.delete({ where: { productId_mediaId: { productId: id, mediaId } } });
      if (product.featuredMediaId === mediaId) {
        await tx.product.updateMany({
          where: { id, tenantId, storeId, deletedAt: null, featuredMediaId: mediaId },
          data: { featuredMediaId: null },
        });
      }
      const remaining = await tx.productMedia.findMany({
        where: { productId: id },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { mediaId: true },
      });
      for (const [position, item] of remaining.entries()) {
        await tx.productMedia.update({
          where: { productId_mediaId: { productId: id, mediaId: item.mediaId } },
          data: { position },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await this.auditService.logAction({
      tenantId, userId, storeId, module: 'Products', action: 'products.detach_media',
      entityType: 'Product', entityId: product.id, metadata: { mediaId },
    });
    return { success: true };
  }

  private async findScopedProduct(tenantId: string, storeId: string, id: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const product = await this.prisma.product.findFirst({ where: { id, tenantId, storeId, deletedAt: null } });
    if (!product) throw new NotFoundException('Product not found in store scope');
    return product;
  }

  private async assertSkuAndBarcodeAvailable(
    tenantId: string,
    sku?: string | null,
    barcode?: string | null,
    excludeVariantId?: string,
  ) {
    const normalizedSku = this.normalizeOptional(sku);
    const normalizedBarcode = this.normalizeOptional(barcode);
    if (normalizedSku) {
      const existing = await this.prisma.productVariant.findFirst({
        where: { tenantId, sku: normalizedSku, ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}) },
        select: { id: true },
      });
      if (existing) throw new ConflictException('SKU already exists for this tenant');
    }
    if (normalizedBarcode) {
      const existing = await this.prisma.productVariant.findFirst({
        where: { tenantId, barcode: normalizedBarcode, ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}) },
        select: { id: true },
      });
      if (existing) throw new ConflictException('Barcode already exists for this tenant');
    }
  }

  private mediaUrl(media: any): string | null {
    if (!media || media.deletedAt) return null;
    const preferred = media.variants?.find((item: any) => item.variant === 'medium')
      ?? media.variants?.find((item: any) => item.variant === 'thumbnail');
    const url = this.storage.getUrl(preferred?.path ?? media.path, media.storageDriver as StorageDriver);
    return /^https?:\/\//i.test(url) || url.startsWith('/') ? url : null;
  }

  private mapProduct(product: any) {
    const metadata = (product.metadata as Record<string, unknown> | null) ?? {};
    const media = (product.productMedia ?? []).map((link: any) => ({
      id: link.media.id,
      url: this.mediaUrl(link.media),
      altText: link.media.altText ?? product.name,
      position: link.position,
      isPrimary: link.media.id === product.featuredMediaId,
      manageable: true,
    })).filter((item: any) => Boolean(item.url));
    if (!media.length && product.featuredMedia?.tenantId === product.tenantId) {
      const url = this.mediaUrl(product.featuredMedia);
      if (url) media.push({
        id: product.featuredMedia.id,
        url,
        altText: product.featuredMedia.altText ?? product.name,
        position: 0,
        isPrimary: true,
        manageable: true,
      });
    }
    if (!media.length) {
      for (const image of product.images ?? []) {
        if (/^https?:\/\//i.test(image.url) || image.url.startsWith('/')) {
          media.push({
            id: image.id,
            url: image.url,
            altText: image.altText ?? product.name,
            position: image.position,
            isPrimary: false,
            manageable: false,
          });
        }
      }
    }

    const variants = (product.variants ?? []).map((variant: any) => {
      const inventory = (variant.inventory ?? []).map((item: any) => ({
        id: item.id, warehouse: item.warehouse, onHand: item.onHand,
        available: item.available, reserved: item.reserved, allocated: item.allocated,
        damaged: item.damaged, status: item.status,
      }));
      return {
        id: variant.id, name: variant.name, sku: variant.sku, barcode: variant.barcode,
        color: variant.color, size: variant.size,
        price: variant.price?.toString?.() ?? String(variant.price ?? 0),
        compareAtPrice: variant.compareAtPrice?.toString?.() ?? null,
        costPrice: variant.costPrice?.toString?.() ?? null,
        weight: variant.weight?.toString?.() ?? null,
        isActive: variant.isActive, position: variant.position, inventory,
        stock: inventory.reduce((totals: any, item: any) => ({
          onHand: totals.onHand + item.onHand,
          available: totals.available + item.available,
          reserved: totals.reserved + item.reserved,
          allocated: totals.allocated + item.allocated,
          damaged: totals.damaged + item.damaged,
        }), { onHand: 0, available: 0, reserved: 0, allocated: 0, damaged: 0 }),
      };
    });
    const stock = variants.reduce((totals: any, variant: any) => ({
      onHand: totals.onHand + variant.stock.onHand,
      available: totals.available + variant.stock.available,
      reserved: totals.reserved + variant.stock.reserved,
      allocated: totals.allocated + variant.stock.allocated,
      damaged: totals.damaged + variant.stock.damaged,
    }), { onHand: 0, available: 0, reserved: 0, allocated: 0, damaged: 0 });
    const defaultVariant = variants[0];
    const prices = variants.filter((variant: any) => variant.isActive).map((variant: any) => Number(variant.price));
    return {
      id: product.id, tenantId: product.tenantId, storeId: product.storeId, store: product.store,
      name: product.name, slug: product.slug, description: product.description,
      shortDescription: typeof metadata.shortDescription === 'string' ? metadata.shortDescription : null,
      status: this.mapVisibilityToStatus(product.visibility), visibility: product.visibility,
      publishedAt: product.publishedAt, trackInventory: metadata.trackInventory !== false,
      sku: defaultVariant?.sku ?? null, barcode: defaultVariant?.barcode ?? null,
      price: defaultVariant?.price ?? '0', compareAtPrice: defaultVariant?.compareAtPrice ?? null,
      costPrice: defaultVariant?.costPrice ?? null, weight: defaultVariant?.weight ?? null,
      priceSummary: {
        min: prices.length ? Math.min(...prices).toString() : '0',
        max: prices.length ? Math.max(...prices).toString() : '0',
        currency: 'DZD',
      },
      variantCount: variants.length, variants, media, stock,
      createdAt: product.createdAt, updatedAt: product.updatedAt,
    };
  }
}
