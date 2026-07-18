import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateStoreShippingProviderDto } from '../dto/create-store-shipping-provider.dto';
import { UpdateStoreShippingProviderDto } from '../dto/update-store-shipping-provider.dto';
import { ListShippingDto } from '../dto/list-shipping.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class ShippingProvidersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllGlobalProviders(query: ListShippingDto) {
    const where: Prisma.ShippingProviderWhereInput = { isActive: true };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = query.page || 1;
    const limit = query.limit || 20;

    const [items, total] = await Promise.all([
      this.prisma.shippingProvider.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.shippingProvider.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findAllStoreProviders(tenantId: string, storeId: string, query: ListShippingDto) {
    const where: Prisma.StoreShippingProviderWhereInput = { tenantId, storeId };

    const page = query.page || 1;
    const limit = query.limit || 20;

    const [items, total] = await Promise.all([
      this.prisma.storeShippingProvider.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: { shippingProvider: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.storeShippingProvider.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async createStoreProvider(tenantId: string, storeId: string, dto: CreateStoreShippingProviderDto) {
    const globalProvider = await this.prisma.shippingProvider.findUnique({
      where: { id: dto.shippingProviderId }
    });
    if (!globalProvider) throw new NotFoundException('Shipping provider not found');

    const existing = await this.prisma.storeShippingProvider.findUnique({
      where: {
        storeId_shippingProviderId: {
          storeId,
          shippingProviderId: dto.shippingProviderId
        }
      }
    });

    if (existing) {
      throw new ConflictException('This provider is already added to the store');
    }

    return this.prisma.storeShippingProvider.create({
      data: {
        tenantId,
        storeId,
        shippingProviderId: dto.shippingProviderId,
        displayName: dto.displayName,
        isActive: dto.isActive ?? true,
        isDefault: dto.isDefault ?? false,
        settings: dto.settings || Prisma.DbNull,
      },
      include: { shippingProvider: true }
    });
  }

  async updateStoreProvider(tenantId: string, storeId: string, id: string, dto: UpdateStoreShippingProviderDto) {
    const provider = await this.prisma.storeShippingProvider.findFirst({
      where: { id, tenantId, storeId }
    });
    if (!provider) throw new NotFoundException('Store shipping provider not found');

    const data: unknown = { ...dto };
    delete (data as any).shippingProviderId; // Cannot change global provider ref
    if ((data as any).settings === undefined) delete (data as any).settings;
    else if ((data as any).settings === null) (data as any).settings = Prisma.DbNull;

    return this.prisma.storeShippingProvider.update({
      where: { id },
      data: data as any,
      include: { shippingProvider: true }
    });
  }
}
