import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';

export interface FindInventoryMovementsParams {
  tenantId: string;
  inventoryId: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class FindInventoryMovementsQuery {
  constructor(private readonly prisma: PrismaService) {}

  async execute(params: FindInventoryMovementsParams) {
    const { tenantId, inventoryId, page = 1, limit = 10 } = params;
    const skip = (page - 1) * limit;

    const inventory = await this.prisma.inventory.findUnique({
      where: { id: inventoryId, tenantId },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory record not found');
    }

    const where = {
      tenantId,
      inventoryId,
    };

    const [data, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { timestamp: 'desc' },
        include: {
          actor: {
            include: {
              user: {
                select: { firstName: true, lastName: true }
              }
            }
          }
        }
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);

    return {
      items: data.map(item => ({
        id: item.id,
        tenantId: item.tenantId,
        inventoryId: item.inventoryId,
        type: item.type,
        quantity: item.quantity,
        quantityBefore: item.quantityBefore,
        quantityAfter: item.quantityAfter,
        reason: item.reason,
        referenceType: item.referenceType,
        referenceId: item.referenceId,
        actorId: item.actorId,
        actorName: item.actor?.user ? `${item.actor.user.firstName} ${item.actor.user.lastName}`.trim() : null,
        timestamp: item.timestamp,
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
