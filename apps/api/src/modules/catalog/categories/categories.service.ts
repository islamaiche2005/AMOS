import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  private generateSlug(name: string): string {
    if (!name) return '';
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async ensureUniqueSlug(tenantId: string, slug: string, excludeId?: string): Promise<string> {
    let currentSlug = slug || 'category';
    let counter = 1;
    
    while (true) {
      const existing = await (this.prisma as unknown as Record<string, any>)[`category`].findFirst({
        where: {
          tenantId,
          slug: currentSlug,
          ...(excludeId ? { id: { not: excludeId } } : {})
        }
      });
      
      if (!existing) {
        return currentSlug;
      }
      currentSlug = `${slug || 'category'}-${counter}`;
      counter++;
    }
  }

  async create(tenantId: string, dto: Record<string, any>) {
    const baseSlug = dto.slug || this.generateSlug(dto.name);
    const uniqueSlug = await this.ensureUniqueSlug(tenantId, baseSlug);
    
    return (this.prisma as unknown as Record<string, any>)[`category`].create({
      data: { ...dto, slug: uniqueSlug, tenantId }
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
      (this.prisma as unknown as Record<string, any>)[`category`].findMany({
        where,
        skip: Number(skip),
        take: Number(limit),
        orderBy: { createdAt: 'desc' }
      }),
      (this.prisma as unknown as Record<string, any>)[`category`].count({ where })
    ]);

    return { 
      data: items, 
      meta: { 
        total, 
        page: Number(page), 
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit))
      } 
    };
  }

  async findOne(tenantId: string, id: string) {
    const item = await (this.prisma as unknown as Record<string, any>)[`category`].findFirst({
      where: { id, tenantId }
    });
    if (!item) throw new NotFoundException('Category not found');
    return item;
  }

  async update(tenantId: string, id: string, dto: Record<string, any>) {
    const dataToUpdate = { ...dto };
    
    if (dto.name || dto.slug) {
      const currentCategory = await this.findOne(tenantId, id);
      const baseSlug = dto.slug || (dto.name ? this.generateSlug(dto.name) : currentCategory.slug);
      dataToUpdate.slug = await this.ensureUniqueSlug(tenantId, baseSlug, id);
    }

    await (this.prisma as unknown as Record<string, any>)[`category`].updateMany({
      where: { id, tenantId },
      data: dataToUpdate
    });
    
    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string) {
    return (this.prisma as unknown as Record<string, any>)[`category`].deleteMany({
      where: { id, tenantId }
    });
  }
}
