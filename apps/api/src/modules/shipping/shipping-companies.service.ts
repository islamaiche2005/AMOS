import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { IsString, IsOptional, IsBoolean, IsObject } from 'class-validator';

export class CreateCompanyDto {
  @IsString()
  storeId!: string;

  @IsString()
  code!: string; // The code of the provider (e.g. YALIDINE)
  
  @IsString()
  @IsOptional()
  displayName?: string;
  
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
  
  @IsObject()
  @IsOptional()
  settings?: Record<string, any>;
}

export class UpdateCompanyDto {
  @IsString()
  @IsOptional()
  displayName?: string;
  
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
  
  @IsObject()
  @IsOptional()
  settings?: Record<string, any>;
}

@Injectable()
export class ShippingCompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async listCompanies(tenantId: string) {
    return this.prisma.storeShippingProvider.findMany({
      where: { tenantId },
      include: { shippingProvider: true }
    });
  }

  async getCompany(tenantId: string, id: string) {
    const company = await this.prisma.storeShippingProvider.findFirst({
      where: { id, tenantId },
      include: { shippingProvider: true }
    });
    if (!company) throw new NotFoundException('Shipping company not found');
    return company;
  }

  async createCompany(tenantId: string, userId: string, dto: CreateCompanyDto) {
    if (!dto.storeId) {
      throw new BadRequestException('storeId is required');
    }
    const store = await this.prisma.store.findFirst({
      where: { id: dto.storeId, tenantId, deletedAt: null },
    });
    if (!store) throw new NotFoundException('Store not found in tenant scope');

    // Upsert global ShippingProvider
    const globalProvider = await this.prisma.shippingProvider.upsert({
      where: { code: dto.code },
      update: {},
      create: { code: dto.code, name: dto.code }
    });

    // Check if already exists for store
    const existing = await this.prisma.storeShippingProvider.findFirst({
      where: { tenantId, storeId: store.id, shippingProviderId: globalProvider.id }
    });

    if (existing) throw new ConflictException('Shipping company already configured for this store');

    const company = await this.prisma.storeShippingProvider.create({
      data: {
        tenantId,
        storeId: store.id,
        shippingProviderId: globalProvider.id,
        displayName: dto.displayName || dto.code,
        isActive: dto.isActive ?? true,
        settings: dto.settings as Prisma.InputJsonValue
      },
      include: { shippingProvider: true }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: store.id, module: 'Shipping', action: 'companies.create', entityType: 'StoreShippingProvider', entityId: company.id, after: company
    });

    return company;
  }

  async updateCompany(tenantId: string, userId: string, id: string, dto: UpdateCompanyDto) {
    const before = await this.getCompany(tenantId, id);

    const updated = await this.prisma.storeShippingProvider.update({
      where: { id },
      data: {
        displayName: dto.displayName,
        isActive: dto.isActive,
        settings: dto.settings as Prisma.InputJsonValue
      },
      include: { shippingProvider: true }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: updated.storeId, module: 'Shipping', action: 'companies.update', entityType: 'StoreShippingProvider', entityId: updated.id, before, after: updated
    });

    return updated;
  }

  async deleteCompany(tenantId: string, userId: string, id: string) {
    const before = await this.getCompany(tenantId, id);
    
    await this.prisma.storeShippingProvider.delete({
      where: { id }
    });

    this.auditService.logAction({
      tenantId, userId, storeId: before.storeId, module: 'Shipping', action: 'companies.delete', entityType: 'StoreShippingProvider', entityId: id, before
    });

    return { success: true };
  }
}
