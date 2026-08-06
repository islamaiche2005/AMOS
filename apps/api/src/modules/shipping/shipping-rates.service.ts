import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { IsString, IsNumber, IsOptional, IsBoolean } from 'class-validator';

export class CreateRateDto {
  @IsString()
  wilayaId!: string;

  @IsNumber()
  homeDeliveryPrice!: number;

  @IsNumber()
  officeDeliveryPrice!: number;

  @IsBoolean()
  @IsOptional()
  homeDeliveryEnabled?: boolean;

  @IsBoolean()
  @IsOptional()
  officeDeliveryEnabled?: boolean;
}

export class UpdateRateDto {
  @IsNumber()
  @IsOptional()
  homeDeliveryPrice?: number;

  @IsNumber()
  @IsOptional()
  officeDeliveryPrice?: number;
  homeDeliveryEnabled?: boolean;
  officeDeliveryEnabled?: boolean;
}

@Injectable()
export class ShippingRatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async listRates(tenantId: string, companyId: string) {
    return this.prisma.shippingRate.findMany({
      where: { tenantId, storeShippingProviderId: companyId },
      include: { wilaya: true }
    });
  }

  async getRate(tenantId: string, companyId: string, id: string) {
    const rate = await this.prisma.shippingRate.findFirst({
      where: { id, tenantId, storeShippingProviderId: companyId },
      include: { wilaya: true }
    });
    if (!rate) throw new NotFoundException('Shipping rate not found');
    return rate;
  }

  async createRate(tenantId: string, userId: string, companyId: string, dto: CreateRateDto) {
    const company = await this.prisma.storeShippingProvider.findFirst({
      where: { id: companyId, tenantId }
    });
    if (!company) throw new NotFoundException('Shipping company not found');

    const existing = await this.prisma.shippingRate.findFirst({
      where: { storeShippingProviderId: companyId, wilayaId: dto.wilayaId }
    });
    if (existing) throw new ConflictException('Rate already configured for this wilaya');

    const rate = await this.prisma.shippingRate.create({
      data: {
        tenantId,
        storeId: company.storeId,
        storeShippingProviderId: companyId,
        wilayaId: dto.wilayaId,
        homeDeliveryPrice: dto.homeDeliveryPrice,
        officeDeliveryPrice: dto.officeDeliveryPrice,
        homeDeliveryEnabled: dto.homeDeliveryEnabled ?? true,
        officeDeliveryEnabled: dto.officeDeliveryEnabled ?? true
      },
      include: { wilaya: true }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: company.storeId, module: 'Shipping', action: 'rates.create', entityType: 'ShippingRate', entityId: rate.id, after: rate
    });

    return rate;
  }

  async updateRate(tenantId: string, userId: string, companyId: string, id: string, dto: UpdateRateDto) {
    const before = await this.getRate(tenantId, companyId, id);

    const updated = await this.prisma.shippingRate.update({
      where: { id },
      data: {
        homeDeliveryPrice: dto.homeDeliveryPrice,
        officeDeliveryPrice: dto.officeDeliveryPrice,
        homeDeliveryEnabled: dto.homeDeliveryEnabled,
        officeDeliveryEnabled: dto.officeDeliveryEnabled
      },
      include: { wilaya: true }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: updated.storeId, module: 'Shipping', action: 'rates.update', entityType: 'ShippingRate', entityId: id, before, after: updated
    });

    return updated;
  }

  async deleteRate(tenantId: string, userId: string, companyId: string, id: string) {
    const before = await this.getRate(tenantId, companyId, id);
    
    await this.prisma.shippingRate.delete({
      where: { id }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: before.storeId, module: 'Shipping', action: 'rates.delete', entityType: 'ShippingRate', entityId: id, before
    });

    return { success: true };
  }
}
