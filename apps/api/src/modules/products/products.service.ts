import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductDto } from './dto/query-product.dto';
import { AttachProductMediaDto } from './dto/attach-product-media.dto';
import { SetFeaturedMediaDto } from './dto/set-featured-media.dto';
import { ReorderProductMediaDto } from './dto/reorder-product-media.dto';
import { Prisma, ProductVisibility } from '@prisma/client';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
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
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async ensureUniqueSlug(storeId: string, slug: string, excludeProductId?: string): Promise<string> {
    let currentSlug = slug;
    let counter = 1;
    
    while (true) {
      const existing = await this.prisma.product.findFirst({
        where: {
          storeId,
          slug: currentSlug,
          deletedAt: null,
          ...(excludeProductId ? { id: { not: excludeProductId } } : {})
        }
      });
      
      if (!existing) {
        return currentSlug;
      }
      currentSlug = `${slug}-${counter}`;
      counter++;
    }
  }

  private async getDefaultStoreId(tenantId: string): Promise<string> {
    const store = await this.prisma.store.findFirst({
      where: { tenantId }
    });
    if (!store) {
      throw new BadRequestException('No store found for this tenant. Please create a store first.');
    }
    return store.id;
  }

  private async getDefaultWarehouse(tenantId: string): Promise<string> {
    let warehouse = await this.prisma.warehouse.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });

    if (!warehouse) {
      warehouse = await this.prisma.warehouse.create({
        data: {
          tenantId,
          name: 'Default Warehouse',
          code: 'DEFAULT',
          isActive: true,
        }
      });
    }

    return warehouse.id;
  }

  async create(tenantId: string, userId: string, createProductDto: CreateProductDto) {
    const storeId = await this.getDefaultStoreId(tenantId);
    const baseSlug = createProductDto.slug || this.generateSlug(createProductDto.name);
    const uniqueSlug = await this.ensureUniqueSlug(storeId, baseSlug);

    if (createProductDto.barcode) {
      const existingBarcode = await this.prisma.productVariant.findUnique({
        where: { tenantId_barcode: { tenantId, barcode: createProductDto.barcode } }
      });
      if (existingBarcode) {
        throw new ConflictException('Product with this barcode already exists in this tenant.');
      }
    }
    
    if (createProductDto.sku) {
      const existingSku = await this.prisma.productVariant.findUnique({
        where: { tenantId_sku: { tenantId, sku: createProductDto.sku } }
      });
      if (existingSku) {
        throw new ConflictException('Product with this SKU already exists in this tenant.');
      }
    }

    const warehouseId = await this.getDefaultWarehouse(tenantId);

    const product = await this.prisma.product.create({
      data: {
        tenantId,
        storeId,
        name: createProductDto.name,
        slug: uniqueSlug,
        description: createProductDto.description,
        visibility: this.mapStatusToVisibility(createProductDto.status),
        metadata: {
          shortDescription: createProductDto.shortDescription,
          trackInventory: createProductDto.trackInventory ?? true,
        },
        variants: {
          create: {
            tenantId,
            sku: createProductDto.sku,
            barcode: createProductDto.barcode,
            price: createProductDto.price,
            compareAtPrice: createProductDto.compareAtPrice,
            costPrice: createProductDto.costPrice,
            weight: createProductDto.weight,
            inventory: {
              create: {
                tenantId,
                warehouseId,
                physicalStock: 0,
                availableStock: 0,
                reservedStock: 0,
                status: 'OUT_OF_STOCK'
              }
            }
          }
        }
      },
      include: {
        variants: true
      }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Products',
      action: 'products.create',
      entityType: 'Product',
      entityId: product.id,
      after: product,
    });

    return this.mapToFlatProduct(product);
  }

  async findAll(tenantId: string, query: QueryProductDto) {
    const { page = 1, limit = 10, search, status } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      tenantId,
      deletedAt: null,
    };

    if (status) {
      where.visibility = this.mapStatusToVisibility(status);
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { variants: { some: { sku: { contains: search, mode: 'insensitive' } } } }
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { variants: true }
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: data.map(p => this.mapToFlatProduct(p)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: { variants: true }
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.mapToFlatProduct(product);
  }

  async update(tenantId: string, userId: string, id: string, updateProductDto: UpdateProductDto) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { variants: true }
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    let newSlug: string | undefined;
    if (updateProductDto.slug) {
      newSlug = await this.ensureUniqueSlug(product.storeId, updateProductDto.slug, id);
    }

    if (updateProductDto.barcode) {
      const existingBarcode = await this.prisma.productVariant.findFirst({
        where: { tenantId, barcode: updateProductDto.barcode, productId: { not: id } }
      });
      if (existingBarcode) {
        throw new ConflictException('Product with this barcode already exists.');
      }
    }

    if (updateProductDto.sku) {
      const existingSku = await this.prisma.productVariant.findFirst({
        where: { tenantId, sku: updateProductDto.sku, productId: { not: id } }
      });
      if (existingSku) {
        throw new ConflictException('Product with this SKU already exists.');
      }
    }

    const metadata = (product.metadata as Record<string, any>) || {};
    if (updateProductDto.shortDescription !== undefined) metadata.shortDescription = updateProductDto.shortDescription;
    if (updateProductDto.trackInventory !== undefined) metadata.trackInventory = updateProductDto.trackInventory;

    const variantId = product.variants[0]?.id;

    const updatedProduct = await this.prisma.product.update({
      where: { id },
      data: {
        name: updateProductDto.name,
        slug: newSlug,
        description: updateProductDto.description,
        ...(updateProductDto.status && { visibility: this.mapStatusToVisibility(updateProductDto.status) }),
        metadata,
        ...(variantId && {
          variants: {
            update: {
              where: { id: variantId },
              data: {
                sku: updateProductDto.sku,
                barcode: updateProductDto.barcode,
                price: updateProductDto.price,
                compareAtPrice: updateProductDto.compareAtPrice,
                costPrice: updateProductDto.costPrice,
                weight: updateProductDto.weight,
              }
            }
          }
        })
      },
      include: { variants: true }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: product.storeId,
      module: 'Products',
      action: 'products.update',
      entityType: 'Product',
      entityId: product.id,
      before: product,
      after: updatedProduct,
    });

    return this.mapToFlatProduct(updatedProduct);
  }

  async remove(tenantId: string, userId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    await this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: product.storeId,
      module: 'Products',
      action: 'products.delete',
      entityType: 'Product',
      entityId: product.id,
      before: product,
    });

    return { success: true };
  }

  async attachMedia(tenantId: string, userId: string, id: string, dto: AttachProductMediaDto) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundException('Product not found');

    const mediaList = await this.prisma.media.findMany({
      where: {
        id: { in: dto.mediaIds },
        tenantId,
        deletedAt: null,
      }
    });

    if (mediaList.length !== dto.mediaIds.length) {
      throw new BadRequestException('One or more media items not found or do not belong to this tenant');
    }

    const currentMedia = await this.prisma.productMedia.findMany({
      where: { productId: id },
      orderBy: { position: 'desc' }
    });

    let currentPos = currentMedia.length > 0 ? currentMedia[0].position + 1 : 0;
    const existingMediaIds = new Set(currentMedia.map(m => m.mediaId));

    const newAttachments = [];
    for (const mId of dto.mediaIds) {
      if (!existingMediaIds.has(mId)) {
        newAttachments.push({
          productId: id,
          mediaId: mId,
          position: currentPos++,
        });
        existingMediaIds.add(mId); // in case duplicates are in the input array
      }
    }

    if (newAttachments.length > 0) {
      await this.prisma.productMedia.createMany({
        data: newAttachments,
        skipDuplicates: true,
      });

      this.auditService.logAction({
        tenantId,
        userId,
        storeId: product.storeId,
        module: 'Products',
        action: 'products.attach_media',
        entityType: 'Product',
        entityId: product.id,
        metadata: { attachedCount: newAttachments.length, mediaIds: dto.mediaIds },
      });
    }

    return { success: true, attachedCount: newAttachments.length };
  }

  async setFeaturedMedia(tenantId: string, userId: string, id: string, dto: SetFeaturedMediaDto) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundException('Product not found');

    const link = await this.prisma.productMedia.findUnique({
      where: { productId_mediaId: { productId: id, mediaId: dto.mediaId } }
    });

    if (!link) {
      throw new BadRequestException('Media must be attached to the product before being set as featured');
    }

    await this.prisma.product.update({
      where: { id },
      data: { featuredMediaId: dto.mediaId }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: product.storeId,
      module: 'Products',
      action: 'products.set_featured_media',
      entityType: 'Product',
      entityId: product.id,
      metadata: { featuredMediaId: dto.mediaId },
    });

    return { success: true };
  }

  async reorderMedia(tenantId: string, userId: string, id: string, dto: ReorderProductMediaDto) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundException('Product not found');

    const currentMedia = await this.prisma.productMedia.findMany({
      where: { productId: id }
    });

    if (currentMedia.length !== dto.mediaIds.length) {
      throw new BadRequestException('Reorder list must contain exactly all attached media IDs');
    }

    const currentIds = new Set(currentMedia.map(m => m.mediaId));
    const uniqueSubmittedIds = new Set(dto.mediaIds);

    if (uniqueSubmittedIds.size !== dto.mediaIds.length) {
      throw new BadRequestException('Duplicate media IDs are not allowed in the reorder list');
    }

    for (const mId of dto.mediaIds) {
      if (!currentIds.has(mId)) {
        throw new BadRequestException(`Media ID ${mId} is not attached to this product`);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.mediaIds.length; i++) {
        await tx.productMedia.update({
          where: { productId_mediaId: { productId: id, mediaId: dto.mediaIds[i] } },
          data: { position: i }
        });
      }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: product.storeId,
      module: 'Products',
      action: 'products.reorder_media',
      entityType: 'Product',
      entityId: product.id,
    });

    return { success: true };
  }

  async detachMedia(tenantId: string, userId: string, id: string, mediaId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundException('Product not found');

    const link = await this.prisma.productMedia.findUnique({
      where: { productId_mediaId: { productId: id, mediaId } }
    });

    if (!link) {
      throw new NotFoundException('Media attachment not found on this product');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.productMedia.delete({
        where: { productId_mediaId: { productId: id, mediaId } }
      });

      if (product.featuredMediaId === mediaId) {
        await tx.product.update({
          where: { id },
          data: { featuredMediaId: null }
        });
      }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: product.storeId,
      module: 'Products',
      action: 'products.detach_media',
      entityType: 'Product',
      entityId: product.id,
      metadata: { mediaId },
    });

    return { success: true };
  }

  private mapToFlatProduct(product: any) {
    const variant = product.variants?.[0] || {};
    const meta = product.metadata || {};

    return {
      id: product.id,
      tenantId: product.tenantId,
      name: product.name,
      slug: product.slug,
      description: product.description,
      shortDescription: meta.shortDescription || null,
      status: this.mapVisibilityToStatus(product.visibility),
      sku: variant.sku || null,
      barcode: variant.barcode || null,
      price: variant.price || 0,
      compareAtPrice: variant.compareAtPrice || null,
      costPrice: variant.costPrice || null,
      weight: variant.weight || null,
      trackInventory: meta.trackInventory ?? true,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
