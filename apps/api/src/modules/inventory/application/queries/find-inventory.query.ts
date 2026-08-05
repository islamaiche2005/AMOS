import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface FindInventoryParams {
  tenantId: string;
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}

@Injectable()
export class FindInventoryQuery {
  constructor(private readonly prisma: PrismaService) {}

  async execute(params: FindInventoryParams) {
    const { tenantId, page = 1, limit = 10, search, status } = params;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryWhereInput = {
      tenantId,
    };

    if (status) {
      where.status = status as any;
    }

    if (search) {
      where.productVariant = {
        OR: [
          { sku: { contains: search, mode: 'insensitive' } },
          { product: { name: { contains: search, mode: 'insensitive' } } }
        ]
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          productVariant: {
            include: {
              product: {
                select: { name: true }
              }
            }
          },
          warehouse: {
            select: { name: true }
          }
        }
      }),
      this.prisma.inventory.count({ where }),
    ]);

    return {
      items: data.map(item => ({
        id: item.id,
        tenantId: item.tenantId,
        warehouseId: item.warehouseId,
        warehouseName: item.warehouse?.name,
        variantId: item.productVariantId,
        productName: item.productVariant?.product?.name,
        sku: item.productVariant?.sku,
        onHand: item.onHand,
        reserved: item.reserved,
        available: item.available,
        minStockLevel: item.minStockLevel || 5, // Default requirement
        status: item.status,
        lastMovementAt: item.lastMovementAt,
        updatedAt: item.updatedAt
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
