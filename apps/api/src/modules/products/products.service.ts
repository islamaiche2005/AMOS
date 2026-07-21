import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductDto } from './dto/query-product.dto';
import { Prisma, ProductVisibility } from '@prisma/client';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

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

  async create(tenantId: string, createProductDto: CreateProductDto) {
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
          }
        }
      },
      include: {
        variants: true
      }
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

  async update(tenantId: string, id: string, updateProductDto: UpdateProductDto) {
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

    return this.mapToFlatProduct(updatedProduct);
  }

  async remove(tenantId: string, id: string) {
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
