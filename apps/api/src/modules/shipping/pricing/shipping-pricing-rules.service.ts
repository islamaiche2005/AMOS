import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  PricingCalculationStrategy,
  ShippingPricingDeliveryMode,
  ShippingPricingRule,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import {
  CreateShippingPricingRuleDto,
  UpdateShippingPricingRuleDto,
} from './dto/shipping-pricing-rule.dto';

interface NormalizedRuleInput {
  name: string;
  enabled: boolean;
  priority: number;
  productId: string | null;
  productVariantId: string | null;
  wilayaId: string | null;
  commune: string | null;
  deliveryMode: ShippingPricingDeliveryMode | null;
  storeShippingProviderId: string | null;
  currency: string;
  basePrice: Prisma.Decimal;
  codFee: Prisma.Decimal;
  insuranceFee: Prisma.Decimal;
  surcharge: Prisma.Decimal;
  fuelSurcharge: Prisma.Decimal;
  remoteAreaFee: Prisma.Decimal;
  isFreeShipping: boolean;
}

@Injectable()
export class ShippingPricingRulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listRules(tenantId: string, storeId: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const rules = await this.prisma.shippingPricingRule.findMany({
      where: { tenantId, storeId },
      orderBy: [{ priority: 'desc' }, { id: 'asc' }],
    });
    return rules.map((rule) => this.publicRule(rule));
  }

  async getRule(tenantId: string, storeId: string, ruleId: string) {
    const rule = await this.scopedRule(this.prisma, tenantId, storeId, ruleId);
    return this.publicRule(rule);
  }

  async createRule(
    tenantId: string,
    storeId: string,
    actorId: string,
    dto: CreateShippingPricingRuleDto,
  ) {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const normalized = this.normalize(dto);
        await this.validateOwnership(tx, tenantId, storeId, normalized);
        await this.assertNoDuplicate(tx, tenantId, storeId, normalized);
        return tx.shippingPricingRule.create({
          data: this.writeData(tenantId, storeId, normalized),
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      void this.auditService.logAction({
        tenantId,
        storeId,
        userId: actorId,
        module: 'Shipping',
        action: 'shipping_pricing_rules.create',
        entityType: 'ShippingPricingRule',
        entityId: created.id,
        after: this.publicRule(created),
      });
      return this.publicRule(created);
    } catch (error: any) {
      if (error?.code === 'P2034') {
        throw new ConflictException('An equivalent shipping pricing rule already exists');
      }
      throw error;
    }
  }

  async updateRule(
    tenantId: string,
    storeId: string,
    actorId: string,
    ruleId: string,
    dto: UpdateShippingPricingRuleDto,
  ) {
    try {
      const { before, updated } = await this.prisma.$transaction(async (tx) => {
        const current = await this.scopedRule(tx, tenantId, storeId, ruleId);
        const normalized = this.normalize(dto, current);
        await this.validateOwnership(tx, tenantId, storeId, normalized);
        await this.assertNoDuplicate(tx, tenantId, storeId, normalized, ruleId);
        const updatedRule = await tx.shippingPricingRule.update({
          where: { id: ruleId },
          data: this.writeData(tenantId, storeId, normalized),
        });
        return { before: current, updated: updatedRule };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      void this.auditService.logAction({
        tenantId,
        storeId,
        userId: actorId,
        module: 'Shipping',
        action: 'shipping_pricing_rules.update',
        entityType: 'ShippingPricingRule',
        entityId: ruleId,
        before: this.publicRule(before),
        after: this.publicRule(updated),
      });
      return this.publicRule(updated);
    } catch (error: any) {
      if (error?.code === 'P2034') {
        throw new ConflictException('An equivalent shipping pricing rule already exists');
      }
      throw error;
    }
  }

  async setEnabled(
    tenantId: string,
    storeId: string,
    actorId: string,
    ruleId: string,
    enabled: boolean,
  ) {
    return this.updateRule(tenantId, storeId, actorId, ruleId, { enabled });
  }

  private normalize(
    dto: CreateShippingPricingRuleDto | UpdateShippingPricingRuleDto,
    current?: ShippingPricingRule,
  ): NormalizedRuleInput {
    const decimal = (value: number | undefined, fallback?: Prisma.Decimal) => {
      const result = value === undefined ? (fallback ?? new Prisma.Decimal(0)) : new Prisma.Decimal(value);
      if (!result.isFinite() || result.isNegative()) {
        throw new BadRequestException('Shipping pricing components must be finite and non-negative');
      }
      return result;
    };

    const normalized: NormalizedRuleInput = {
      name: (dto.name ?? current?.name ?? '').trim(),
      enabled: dto.enabled ?? current?.enabled ?? true,
      priority: dto.priority ?? current?.priority ?? 0,
      productId: dto.productId ?? current?.productId ?? null,
      productVariantId: dto.productVariantId ?? current?.productVariantId ?? null,
      wilayaId: dto.wilayaId ?? current?.wilayaId ?? null,
      commune: this.normalizeCommune(dto.commune ?? current?.commune),
      deliveryMode: dto.deliveryMode ?? current?.deliveryMode ?? null,
      storeShippingProviderId:
        dto.storeShippingProviderId ?? current?.storeShippingProviderId ?? null,
      currency: (dto.currency ?? current?.currency ?? 'DZD').trim().toUpperCase(),
      basePrice: decimal(dto.basePrice, current?.basePrice),
      codFee: decimal(dto.codFee, current?.codFee),
      insuranceFee: decimal(dto.insuranceFee, current?.insuranceFee),
      surcharge: decimal(dto.surcharge, current?.surcharge),
      fuelSurcharge: decimal(dto.fuelSurcharge, current?.fuelSurcharge),
      remoteAreaFee: decimal(dto.remoteAreaFee, current?.remoteAreaFee),
      isFreeShipping: dto.isFreeShipping ?? current?.isFreeShipping ?? false,
    };

    if (!normalized.name) throw new BadRequestException('Rule name is required');
    if (!/^[A-Z]{3}$/.test(normalized.currency)) {
      throw new BadRequestException('Invalid shipping currency');
    }
    if (normalized.deliveryMode
      && !Object.values(ShippingPricingDeliveryMode).includes(normalized.deliveryMode)) {
      throw new BadRequestException('Invalid shipping delivery mode');
    }
    if (normalized.productVariantId && !normalized.productId) {
      throw new BadRequestException('A variant-specific rule requires productId');
    }
    const total = this.priceComponents(normalized).reduce(
      (sum, component) => sum.plus(component),
      new Prisma.Decimal(0),
    );
    if (normalized.isFreeShipping && !total.isZero()) {
      throw new BadRequestException('Explicit free-shipping rules must have zero pricing components');
    }
    if (!normalized.isFreeShipping && total.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Zero shipping requires explicit free-shipping intent');
    }
    return normalized;
  }

  private async validateOwnership(
    tx: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
    input: NormalizedRuleInput,
  ): Promise<void> {
    await this.assertStore(tx, tenantId, storeId);

    if (input.productId) {
      const product = await tx.product.findFirst({
        where: { id: input.productId, tenantId, storeId, deletedAt: null },
        select: { id: true },
      });
      if (!product) throw new BadRequestException('Product is unavailable for this store');
    }
    if (input.productVariantId) {
      const variant = await tx.productVariant.findFirst({
        where: {
          id: input.productVariantId,
          tenantId,
          productId: input.productId!,
          product: { tenantId, storeId, deletedAt: null },
        },
        select: { id: true },
      });
      if (!variant) throw new BadRequestException('Variant is unavailable for this product and store');
    }
    if (input.wilayaId) {
      const wilaya = await tx.wilaya.findUnique({
        where: { id: input.wilayaId },
        select: { id: true },
      });
      if (!wilaya) throw new BadRequestException('Selected Wilaya is not configured');
    }
    if (input.storeShippingProviderId) {
      const provider = await tx.storeShippingProvider.findFirst({
        where: { id: input.storeShippingProviderId, tenantId, storeId },
        select: { id: true },
      });
      if (!provider) throw new BadRequestException('Shipping provider is unavailable for this store');
    }
  }

  private async assertNoDuplicate(
    tx: Prisma.TransactionClient,
    tenantId: string,
    storeId: string,
    input: NormalizedRuleInput,
    excludeId?: string,
  ): Promise<void> {
    const duplicate = await tx.shippingPricingRule.findFirst({
      where: {
        id: excludeId ? { not: excludeId } : undefined,
        tenantId,
        storeId,
        productId: input.productId,
        productVariantId: input.productVariantId,
        wilayaId: input.wilayaId,
        commune: input.commune,
        deliveryMode: input.deliveryMode,
        storeShippingProviderId: input.storeShippingProviderId,
        currency: input.currency,
      },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('An equivalent shipping pricing rule already exists');
  }

  private async assertStore(
    client: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
  ): Promise<void> {
    if (!tenantId || !storeId) {
      throw new BadRequestException('Explicit tenant and store scope are required');
    }
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found');
  }

  private async scopedRule(
    client: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
    ruleId: string,
  ): Promise<ShippingPricingRule> {
    const rule = await client.shippingPricingRule.findFirst({
      where: { id: ruleId, tenantId, storeId },
    });
    if (!rule) throw new NotFoundException('Shipping pricing rule not found');
    return rule;
  }

  private writeData(tenantId: string, storeId: string, input: NormalizedRuleInput) {
    return {
      tenantId,
      storeId,
      name: input.name,
      enabled: input.enabled,
      priority: input.priority,
      productId: input.productId,
      productVariantId: input.productVariantId,
      wilayaId: input.wilayaId,
      commune: input.commune,
      deliveryMode: input.deliveryMode,
      storeShippingProviderId: input.storeShippingProviderId,
      currency: input.currency,
      basePrice: input.basePrice,
      codFee: input.codFee,
      insuranceFee: input.insuranceFee,
      surcharge: input.surcharge,
      fuelSurcharge: input.fuelSurcharge,
      remoteAreaFee: input.remoteAreaFee,
      isFreeShipping: input.isFreeShipping,
      calculationStrategy: PricingCalculationStrategy.FLAT,
    };
  }

  private publicRule(rule: ShippingPricingRule) {
    return {
      id: rule.id,
      name: rule.name,
      enabled: rule.enabled,
      priority: rule.priority,
      tenantId: rule.tenantId,
      storeId: rule.storeId,
      productId: rule.productId,
      productVariantId: rule.productVariantId,
      wilayaId: rule.wilayaId,
      commune: rule.commune,
      deliveryMode: rule.deliveryMode,
      storeShippingProviderId: rule.storeShippingProviderId,
      currency: rule.currency,
      basePrice: rule.basePrice.toString(),
      codFee: rule.codFee.toString(),
      insuranceFee: rule.insuranceFee.toString(),
      surcharge: rule.surcharge.toString(),
      fuelSurcharge: rule.fuelSurcharge.toString(),
      remoteAreaFee: rule.remoteAreaFee.toString(),
      isFreeShipping: rule.isFreeShipping,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    };
  }

  private priceComponents(input: NormalizedRuleInput): Prisma.Decimal[] {
    return [
      input.basePrice,
      input.codFee,
      input.insuranceFee,
      input.surcharge,
      input.fuelSurcharge,
      input.remoteAreaFee,
    ];
  }

  private normalizeCommune(commune?: string | null): string | null {
    return commune?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-DZ') || null;
  }
}
