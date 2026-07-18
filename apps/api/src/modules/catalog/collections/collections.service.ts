import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class CollectionsService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: Record<string, unknown>) {
    return (this.prisma as unknown as Record<string, any>)[`collection`].create({
      data: { ...dto, tenantId }
    });
  }

  async findAll(tenantId: string, query: any) {
    const { page = 1, limit = 10, search } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    const [items, total] = await Promise.all([
      (this.prisma as unknown as Record<string, any>)[`collection`].findMany({
        where,
        skip: Number(skip),
        take: Number(limit),
        orderBy: { createdAt: 'desc' }
      }),
      (this.prisma as unknown as Record<string, any>)[`collection`].count({ where })
    ]);

    return { data: items, meta: { total, page: Number(page), limit: Number(limit) } };
  }

  async findOne(tenantId: string, id: string) {
    const item = await (this.prisma as unknown as Record<string, any>)[`collection`].findFirst({
      where: { id, tenantId }
    });
    if (!item) throw new NotFoundException('Collection not found');
    return item;
  }

  async update(tenantId: string, id: string, dto: Record<string, unknown>) {
    return (this.prisma as unknown as Record<string, any>)[`collection`].updateMany({
      where: { id, tenantId },
      data: dto
    });
  }

  async remove(tenantId: string, id: string) {
    return (this.prisma as unknown as Record<string, any>)[`collection`].deleteMany({
      where: { id, tenantId }
    });
  }
}
