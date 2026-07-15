import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateShippingRateDto } from '../dto/create-shipping-rate.dto';
import { UpdateShippingRateDto } from '../dto/update-shipping-rate.dto';
import { ListShippingDto } from '../dto/list-shipping.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class ShippingRatesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string, storeId: string, providerId: string, query: ListShippingDto) {
    const where: Prisma.ShippingRateWhereInput = {
      tenantId,
      storeId,
      storeShippingProviderId: providerId,
    };

    const page = query.page || 1;
    const limit = query.limit || 20;

    const [items, total] = await Promise.all([
      this.prisma.shippingRate.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: { wilaya: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.shippingRate.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async create(tenantId: string, storeId: string, providerId: string, dto: CreateShippingRateDto) {
    const provider = await this.prisma.storeShippingProvider.findFirst({
      where: { id: providerId, tenantId, storeId }
    });
    if (!provider) throw new NotFoundException('Store shipping provider not found');

    const wilaya = await this.prisma.wilaya.findUnique({ where: { id: dto.wilayaId } });
    if (!wilaya) throw new NotFoundException('Wilaya not found');

    const existing = await this.prisma.shippingRate.findUnique({
      where: {
        storeShippingProviderId_wilayaId: {
          storeShippingProviderId: providerId,
          wilayaId: dto.wilayaId,
        }
      }
    });
    if (existing) throw new ConflictException('A rate for this wilaya and provider already exists');

    return this.prisma.shippingRate.create({
      data: {
        tenantId,
        storeId,
        storeShippingProviderId: providerId,
        wilayaId: dto.wilayaId,
        homeDeliveryPrice: dto.homeDeliveryPrice,
        officeDeliveryPrice: dto.officeDeliveryPrice,
        homeDeliveryEnabled: dto.homeDeliveryEnabled ?? true,
        officeDeliveryEnabled: dto.officeDeliveryEnabled ?? true,
      },
      include: { wilaya: true }
    });
  }

  async update(tenantId: string, storeId: string, providerId: string, rateId: string, dto: UpdateShippingRateDto) {
    const rate = await this.prisma.shippingRate.findFirst({
      where: { id: rateId, tenantId, storeId, storeShippingProviderId: providerId }
    });
    if (!rate) throw new NotFoundException('Shipping rate not found');

    return this.prisma.shippingRate.update({
      where: { id: rateId },
      data: {
        ...dto,
      },
      include: { wilaya: true }
    });
  }
}
