import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export class CreateRateDto {
  @IsUUID()
  wilayaId!: string;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  homeDeliveryPrice!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  officeDeliveryPrice!: number;

  @IsBoolean()
  @IsOptional()
  homeDeliveryEnabled?: boolean;

  @IsBoolean()
  @IsOptional()
  officeDeliveryEnabled?: boolean;
}

export class UpdateRateDto {
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  @IsOptional()
  homeDeliveryPrice?: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  @IsOptional()
  officeDeliveryPrice?: number;

  @IsBoolean()
  @IsOptional()
  homeDeliveryEnabled?: boolean;

  @IsBoolean()
  @IsOptional()
  officeDeliveryEnabled?: boolean;
}

@Injectable()
export class ShippingRatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listRates(tenantId: string, storeId: string, companyId: string) {
    await this.scopedCompany(this.prisma, tenantId, storeId, companyId);
    const rates = await this.prisma.shippingRate.findMany({
      where: { tenantId, storeId, storeShippingProviderId: companyId },
      include: { wilaya: true },
      orderBy: { wilaya: { code: 'asc' } },
    });
    return rates.map((rate) => this.publicRate(rate));
  }

  async getRate(tenantId: string, storeId: string, companyId: string, id: string) {
    const rate = await this.scopedRate(this.prisma, tenantId, storeId, companyId, id);
    return this.publicRate(rate);
  }

  async createRate(
    tenantId: string,
    storeId: string,
    userId: string,
    companyId: string,
    dto: CreateRateDto,
  ) {
    try {
      const rate = await this.prisma.$transaction(async (tx) => {
        await this.scopedCompany(tx, tenantId, storeId, companyId);
        const wilaya = await tx.wilaya.findUnique({
          where: { id: dto.wilayaId },
          select: { id: true },
        });
        if (!wilaya) throw new NotFoundException('Wilaya not found');

        const existing = await tx.shippingRate.findFirst({
          where: {
            tenantId,
            storeId,
            storeShippingProviderId: companyId,
            wilayaId: dto.wilayaId,
          },
        });
        if (existing) throw new ConflictException('Rate already configured for this wilaya');

        return tx.shippingRate.create({
          data: {
            tenantId,
            storeId,
            storeShippingProviderId: companyId,
            wilayaId: dto.wilayaId,
            homeDeliveryPrice: dto.homeDeliveryPrice,
            officeDeliveryPrice: dto.officeDeliveryPrice,
            homeDeliveryEnabled: dto.homeDeliveryEnabled ?? true,
            officeDeliveryEnabled: dto.officeDeliveryEnabled ?? true,
          },
          include: { wilaya: true },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      const result = this.publicRate(rate);
      void this.auditService.logAction({
        tenantId,
        userId,
        storeId,
        module: 'Shipping',
        action: 'rates.create',
        entityType: 'ShippingRate',
        entityId: rate.id,
        after: result,
      });
      return result;
    } catch (error: any) {
      if (error?.code === 'P2002' || error?.code === 'P2034') {
        throw new ConflictException('Rate already configured for this wilaya');
      }
      throw error;
    }
  }

  async updateRate(
    tenantId: string,
    storeId: string,
    userId: string,
    companyId: string,
    id: string,
    dto: UpdateRateDto,
  ) {
    const { before, updated } = await this.prisma.$transaction(async (tx) => {
      const current = await this.scopedRate(tx, tenantId, storeId, companyId, id);
      const next = await tx.shippingRate.update({
        where: { id: current.id },
        data: {
          homeDeliveryPrice: dto.homeDeliveryPrice,
          officeDeliveryPrice: dto.officeDeliveryPrice,
          homeDeliveryEnabled: dto.homeDeliveryEnabled,
          officeDeliveryEnabled: dto.officeDeliveryEnabled,
        },
        include: { wilaya: true },
      });
      return { before: current, updated: next };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const result = this.publicRate(updated);
    void this.auditService.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'rates.update',
      entityType: 'ShippingRate',
      entityId: id,
      before: this.publicRate(before),
      after: result,
    });
    return result;
  }

  async deleteRate(
    tenantId: string,
    storeId: string,
    userId: string,
    companyId: string,
    id: string,
  ) {
    const before = await this.prisma.$transaction(async (tx) => {
      const current = await this.scopedRate(tx, tenantId, storeId, companyId, id);
      await tx.shippingRate.delete({ where: { id: current.id } });
      return current;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    void this.auditService.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'rates.delete',
      entityType: 'ShippingRate',
      entityId: id,
      before: this.publicRate(before),
    });
    return { success: true };
  }

  private async scopedCompany(client: any, tenantId: string, storeId: string, id: string) {
    const company = await client.storeShippingProvider.findFirst({
      where: { id, tenantId, storeId },
      select: { id: true },
    });
    if (!company) throw new NotFoundException('Shipping company not found');
    return company;
  }

  private async scopedRate(
    client: any,
    tenantId: string,
    storeId: string,
    companyId: string,
    id: string,
  ) {
    const rate = await client.shippingRate.findFirst({
      where: { id, tenantId, storeId, storeShippingProviderId: companyId },
      include: { wilaya: true },
    });
    if (!rate) throw new NotFoundException('Shipping rate not found');
    return rate;
  }

  private publicRate(rate: any) {
    return {
      id: rate.id,
      storeId: rate.storeId,
      storeShippingProviderId: rate.storeShippingProviderId,
      wilayaId: rate.wilayaId,
      wilaya: rate.wilaya,
      homeDeliveryPrice: rate.homeDeliveryPrice,
      officeDeliveryPrice: rate.officeDeliveryPrice,
      homeDeliveryEnabled: rate.homeDeliveryEnabled,
      officeDeliveryEnabled: rate.officeDeliveryEnabled,
      createdAt: rate.createdAt,
      updatedAt: rate.updatedAt,
    };
  }
}
