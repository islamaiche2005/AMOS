import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { Prisma, ProductVisibility } from '@prisma/client';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, storeId: string, dto: CreateProductDto) {
    // Basic product creation with 1 default variant
    return this.prisma.product.create({
      data: {
        tenantId,
        storeId,
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        visibility: dto.visibility || ProductVisibility.DRAFT,
        categoryId: dto.categoryId,
        brandId: dto.brandId,
        variants: {
          create: [{
            tenantId,
            sku: dto.sku,
            barcode: dto.barcode,
            price: dto.price || 0,
            isDigital: dto.isDigital || false,
            requiresShipping: dto.requiresShipping !== false,
          }]
        }
      },
      include: { variants: true }
    });
  }

  async findAll(tenantId: string, storeId: string, query: any) {
    const { page = 1, limit = 10, search, visibility, categoryId } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      tenantId,
      storeId,
      deletedAt: null,
      ...(visibility && { visibility }),
      ...(categoryId && { categoryId }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { variants: { some: { sku: { contains: search, mode: 'insensitive' } } } }
        ]
      })
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { variants: true, category: true, brand: true },
        skip: Number(skip),
        take: Number(limit),
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.product.count({ where })
    ]);

    return { data: items, meta: { total, page: Number(page), limit: Number(limit) } };
  }

  async findOne(tenantId: string, storeId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, storeId, deletedAt: null },
      include: { variants: true, category: true, brand: true, collections: true, tags: true }
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(tenantId: string, storeId: string, id: string, dto: Record<string, unknown>) {
    return this.prisma.product.updateMany({
      where: { id, tenantId, storeId },
      data: dto
    });
  }

  async remove(tenantId: string, storeId: string, id: string) {
    return this.prisma.product.updateMany({
      where: { id, tenantId, storeId },
      data: { deletedAt: new Date() }
    });
  }
}
