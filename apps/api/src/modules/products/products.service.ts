import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { UpdateProductImageDto } from './dto/update-product-image.dto';
import { ProductStatus } from '@amos/shared';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, storeId: string, dto: CreateProductDto) {
    // Validate store existence & tenant match (already done by guard, but good practice if needed)
    
    // Check if product slug exists in this store
    const existing = await this.prisma.product.findUnique({
      where: {
        storeId_slug: { storeId, slug: dto.slug },
      },
    });

    if (existing) {
      throw new ConflictException(`Product with slug "${dto.slug}" already exists in this store.`);
    }

    return this.prisma.product.create({
      data: {
        ...dto as any,
        ...dto,
        tenantId,
        storeId,
      },
    });
  }

  async findAll(tenantId: string, storeId: string) {
    return this.prisma.product.findMany({
      where: { tenantId, storeId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, storeId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, storeId },
      include: {
        variants: true,
        images: { orderBy: { position: 'asc' } },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(tenantId: string, storeId: string, id: string, dto: UpdateProductDto) {
    // Verify product exists and belongs to tenant/store
    await this.findOne(tenantId, storeId, id);

    if (dto.slug) {
      const existing = await this.prisma.product.findFirst({
        where: {
          storeId,
          slug: dto.slug,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(`Product with slug "${dto.slug}" already exists in this store.`);
      }
    }

    return this.prisma.product.update({
      where: { id },
      data: dto as any,
    });
  }

  async remove(tenantId: string, storeId: string, id: string) {
    // Verify product exists and belongs to tenant/store
    await this.findOne(tenantId, storeId, id);

    // Using ARCHIVED status for soft delete as per Phase 4 spec
    return this.prisma.product.update({
      where: { id },
      data: { status: ProductStatus.ARCHIVED, deletedAt: new Date() },
    });
  }

  // --- VARIANTS ---

  async createVariant(tenantId: string, storeId: string, productId: string, dto: CreateProductVariantDto) {
    // Verify product access
    await this.findOne(tenantId, storeId, productId);

    if (dto.sku) {
      const existingSku = await this.prisma.productVariant.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
      });
      if (existingSku) {
        throw new ConflictException(`SKU "${dto.sku}" is already in use by another variant.`);
      }
    }

    if (dto.barcode) {
      const existingBarcode = await this.prisma.productVariant.findUnique({
        where: { tenantId_barcode: { tenantId, barcode: dto.barcode } },
      });
      if (existingBarcode) {
        throw new ConflictException(`Barcode "${dto.barcode}" is already in use by another variant.`);
      }
    }

    return this.prisma.productVariant.create({
      data: {
        ...dto,
        tenantId,
        productId,
      },
    });
  }

  async updateVariant(tenantId: string, storeId: string, productId: string, variantId: string, dto: UpdateProductVariantDto) {
    // Verify variant belongs to the product, and product belongs to store/tenant
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId },
      include: { product: true },
    });

    if (!variant || variant.product.storeId !== storeId) {
      throw new NotFoundException('Product variant not found');
    }

    if (dto.sku && dto.sku !== variant.sku) {
      const existingSku = await this.prisma.productVariant.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
      });
      if (existingSku) {
        throw new ConflictException(`SKU "${dto.sku}" is already in use.`);
      }
    }

    if (dto.barcode && dto.barcode !== variant.barcode) {
      const existingBarcode = await this.prisma.productVariant.findUnique({
        where: { tenantId_barcode: { tenantId, barcode: dto.barcode } },
      });
      if (existingBarcode) {
        throw new ConflictException(`Barcode "${dto.barcode}" is already in use.`);
      }
    }

    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: dto as any,
    });
  }

  async removeVariant(tenantId: string, storeId: string, productId: string, variantId: string) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId },
      include: { product: true },
    });

    if (!variant || variant.product.storeId !== storeId) {
      throw new NotFoundException('Product variant not found');
    }

    return this.prisma.productVariant.delete({
      where: { id: variantId },
    });
  }

  // --- IMAGES ---

  async createImage(tenantId: string, storeId: string, productId: string, dto: CreateProductImageDto) {
    await this.findOne(tenantId, storeId, productId);

    if (dto.variantId) {
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: dto.variantId, productId, tenantId },
      });
      if (!variant) {
        throw new ForbiddenException('Variant does not belong to this product or does not exist.');
      }
    }

    return this.prisma.productImage.create({
      data: {
        ...dto,
        tenantId,
        productId,
      },
    });
  }

  async updateImage(tenantId: string, storeId: string, productId: string, imageId: string, dto: UpdateProductImageDto) {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId, tenantId },
      include: { product: true },
    });

    if (!image || image.product.storeId !== storeId) {
      throw new NotFoundException('Product image not found');
    }

    if (dto.variantId) {
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: dto.variantId, productId, tenantId },
      });
      if (!variant) {
        throw new ForbiddenException('Variant does not belong to this product or does not exist.');
      }
    }

    return this.prisma.productImage.update({
      where: { id: imageId },
      data: dto as any,
    });
  }

  async removeImage(tenantId: string, storeId: string, productId: string, imageId: string) {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId, tenantId },
      include: { product: true },
    });

    if (!image || image.product.storeId !== storeId) {
      throw new NotFoundException('Product image not found');
    }

    return this.prisma.productImage.delete({
      where: { id: imageId },
    });
  }
}
