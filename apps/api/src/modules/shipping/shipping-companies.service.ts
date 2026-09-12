import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  containsSensitiveKey,
  sanitizeSensitiveData,
} from '../../common/security/sensitive-data-sanitizer';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export class CreateCompanyDto {
  @IsString()
  @MaxLength(64)
  code!: string;

  @IsString()
  @MaxLength(120)
  @IsOptional()
  displayName?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsObject()
  @IsOptional()
  settings?: Record<string, unknown>;
}

export class UpdateCompanyDto {
  @IsString()
  @MaxLength(120)
  @IsOptional()
  displayName?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsObject()
  @IsOptional()
  settings?: Record<string, unknown>;
}

@Injectable()
export class ShippingCompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listCompanies(tenantId: string, storeId: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const companies = await this.prisma.storeShippingProvider.findMany({
      where: { tenantId, storeId },
      include: { shippingProvider: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return companies.map((company) => this.publicCompany(company));
  }

  async getCompany(tenantId: string, storeId: string, id: string) {
    const company = await this.scopedCompany(this.prisma, tenantId, storeId, id);
    return this.publicCompany(company);
  }

  async createCompany(
    tenantId: string,
    storeId: string,
    userId: string,
    dto: CreateCompanyDto,
  ) {
    this.assertPublicSettings(dto.settings);
    const code = dto.code.trim().toUpperCase();
    if (!code) throw new BadRequestException('Shipping provider code is required');

    try {
      const company = await this.prisma.$transaction(async (tx) => {
        await this.assertStore(tx, tenantId, storeId);
        const provider = await tx.shippingProvider.findFirst({
          where: { code, isActive: true },
        });
        if (!provider) {
          throw new BadRequestException('Unsupported or inactive shipping provider');
        }

        const existing = await tx.storeShippingProvider.findFirst({
          where: { tenantId, storeId, shippingProviderId: provider.id },
        });
        if (existing) {
          throw new ConflictException('Shipping company already configured for this store');
        }

        return tx.storeShippingProvider.create({
          data: {
            tenantId,
            storeId,
            shippingProviderId: provider.id,
            displayName: dto.displayName?.trim() || provider.name,
            isActive: dto.isActive ?? true,
            settings: dto.settings as Prisma.InputJsonValue | undefined,
          },
          include: { shippingProvider: true },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      const result = this.publicCompany(company);
      void this.auditService.logAction({
        tenantId,
        userId,
        storeId,
        module: 'Shipping',
        action: 'companies.create',
        entityType: 'StoreShippingProvider',
        entityId: company.id,
        after: result,
      });
      return result;
    } catch (error: any) {
      if (error?.code === 'P2002' || error?.code === 'P2034') {
        throw new ConflictException('Shipping company already configured for this store');
      }
      throw error;
    }
  }

  async updateCompany(
    tenantId: string,
    storeId: string,
    userId: string,
    id: string,
    dto: UpdateCompanyDto,
  ) {
    this.assertPublicSettings(dto.settings);
    const { before, updated } = await this.prisma.$transaction(async (tx) => {
      const current = await this.scopedCompany(tx, tenantId, storeId, id);
      const next = await tx.storeShippingProvider.update({
        where: { id: current.id },
        data: {
          displayName: dto.displayName?.trim(),
          isActive: dto.isActive,
          settings: dto.settings as Prisma.InputJsonValue | undefined,
        },
        include: { shippingProvider: true },
      });
      return { before: current, updated: next };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const result = this.publicCompany(updated);
    void this.auditService.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'companies.update',
      entityType: 'StoreShippingProvider',
      entityId: updated.id,
      before: this.publicCompany(before),
      after: result,
    });
    return result;
  }

  async deleteCompany(tenantId: string, storeId: string, userId: string, id: string) {
    const before = await this.prisma.$transaction(async (tx) => {
      const current = await this.scopedCompany(tx, tenantId, storeId, id);
      await tx.storeShippingProvider.delete({ where: { id: current.id } });
      return current;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    void this.auditService.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'companies.delete',
      entityType: 'StoreShippingProvider',
      entityId: id,
      before: this.publicCompany(before),
    });
    return { success: true };
  }

  private async assertStore(client: any, tenantId: string, storeId: string) {
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found');
  }

  private async scopedCompany(client: any, tenantId: string, storeId: string, id: string) {
    const company = await client.storeShippingProvider.findFirst({
      where: { id, tenantId, storeId },
      include: { shippingProvider: true },
    });
    if (!company) throw new NotFoundException('Shipping company not found');
    return company;
  }

  private assertPublicSettings(settings?: Record<string, unknown>) {
    if (settings && containsSensitiveKey(settings)) {
      throw new BadRequestException('Shipping settings cannot contain secrets or credentials');
    }
  }

  private publicCompany(company: any) {
    return {
      id: company.id,
      storeId: company.storeId,
      shippingProviderId: company.shippingProviderId,
      code: company.shippingProvider.code,
      providerName: company.shippingProvider.name,
      logoUrl: company.shippingProvider.logoUrl,
      displayName: company.displayName,
      isActive: company.isActive,
      isDefault: company.isDefault,
      settings: sanitizeSensitiveData(company.settings),
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  }
}
