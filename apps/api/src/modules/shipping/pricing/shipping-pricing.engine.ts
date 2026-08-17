import { BadRequestException, Injectable } from '@nestjs/common';
import {
  Prisma,
  PricingCalculationStrategy,
  ShippingPricingDeliveryMode,
  ShippingPricingRule,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  ResolvedShippingLine,
  ShippingPricingResolution,
  ShippingPricingResolutionContext,
} from './shipping-pricing.types';

type CandidateRule = ShippingPricingRule;

@Injectable()
export class ShippingPricingEngine {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    context: ShippingPricingResolutionContext,
    transaction?: Prisma.TransactionClient,
  ): Promise<ShippingPricingResolution> {
    const currency = this.normalizeCurrency(context.currency);
    const commune = this.normalizeCommune(context.commune);
    this.validateContext(context);
    const database = transaction ?? this.prisma;

    const store = await database.store.findFirst({
      where: {
        id: context.storeId,
        tenantId: context.tenantId,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!store) throw new BadRequestException('Target store is unavailable');

    const wilaya = await database.wilaya.findUnique({
      where: { id: context.wilayaId },
      select: { id: true },
    });
    if (!wilaya) throw new BadRequestException('Selected Wilaya is not configured');

    if (context.storeShippingProviderId) {
      const provider = await database.storeShippingProvider.findFirst({
        where: {
          id: context.storeShippingProviderId,
          tenantId: context.tenantId,
          storeId: context.storeId,
          isActive: true,
        },
        select: { id: true },
      });
      if (!provider) throw new BadRequestException('Shipping provider is unavailable for this store');
    }

    const uniqueVariantIds = [...new Set(context.items.map((item) => item.productVariantId))];
    const variants = await database.productVariant.findMany({
      where: {
        id: { in: uniqueVariantIds },
        tenantId: context.tenantId,
        isActive: true,
        product: {
          tenantId: context.tenantId,
          storeId: context.storeId,
          deletedAt: null,
        },
      },
      select: { id: true, productId: true },
    });
    const variantProducts = new Map(variants.map((variant) => [variant.id, variant.productId]));
    for (const item of context.items) {
      if (variantProducts.get(item.productVariantId) !== item.productId) {
        throw new BadRequestException('A shipping-pricing item is unavailable');
      }
    }

    const rules = await database.shippingPricingRule.findMany({
      where: {
        tenantId: context.tenantId,
        storeId: context.storeId,
        enabled: true,
        currency,
      },
    });

    const lines = context.items.map((item) => {
      const matching = rules
        .filter((rule) => this.matches(rule, item, context, commune))
        .sort((left, right) => this.compareRules(left, right));
      if (matching.length === 0) {
        throw new BadRequestException('No applicable shipping pricing rule is configured');
      }
      return this.resolveLine(item.productId, item.productVariantId, matching[0]);
    });

    let amount = new Prisma.Decimal(0);
    for (const line of lines) {
      if (line.amount.greaterThan(amount)) amount = line.amount;
    }

    return {
      amount,
      currency,
      explicitFreeShipping: lines.every((line) => line.explicitFreeShipping),
      lines,
    };
  }

  private validateContext(context: ShippingPricingResolutionContext): void {
    if (!context.tenantId || !context.storeId) {
      throw new BadRequestException('Explicit tenant and store scope are required');
    }
    if (!context.items.length) throw new BadRequestException('Shipping-pricing items are required');
    if (!Object.values(ShippingPricingDeliveryMode).includes(context.deliveryMode)) {
      throw new BadRequestException('Invalid shipping delivery mode');
    }
    for (const item of context.items) {
      if (!item.productId || !item.productVariantId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException('Invalid shipping-pricing line');
      }
    }
  }

  private matches(
    rule: CandidateRule,
    item: ShippingPricingResolutionContext['items'][number],
    context: ShippingPricingResolutionContext,
    commune?: string,
  ): boolean {
    if (!rule.storeId
      || rule.tenantId !== context.tenantId
      || rule.storeId !== context.storeId
      || !rule.enabled
      || rule.currency !== context.currency.trim().toUpperCase()) return false;
    if (rule.providerId
      || rule.warehouseId
      || rule.wilaya
      || rule.productCategoryId
      || rule.minWeight
      || rule.maxWeight
      || rule.volumetricWeight) return false;
    if (rule.productVariantId && !rule.productId) return false;
    if (rule.productVariantId && rule.productVariantId !== item.productVariantId) return false;
    if (rule.productId && rule.productId !== item.productId) return false;
    if (rule.wilayaId && rule.wilayaId !== context.wilayaId) return false;
    if (rule.commune && this.normalizeCommune(rule.commune) !== commune) return false;
    if (rule.deliveryMode && rule.deliveryMode !== context.deliveryMode) return false;
    if (rule.storeShippingProviderId) {
      if (!context.storeShippingProviderId
        || rule.storeShippingProviderId !== context.storeShippingProviderId) return false;
    }
    return true;
  }

  private compareRules(left: CandidateRule, right: CandidateRule): number {
    const specificity = this.specificity(right) - this.specificity(left);
    if (specificity !== 0) return specificity;

    const providerSpecificity = Number(Boolean(right.storeShippingProviderId))
      - Number(Boolean(left.storeShippingProviderId));
    if (providerSpecificity !== 0) return providerSpecificity;

    const modeSpecificity = Number(Boolean(right.deliveryMode)) - Number(Boolean(left.deliveryMode));
    if (modeSpecificity !== 0) return modeSpecificity;

    const priority = right.priority - left.priority;
    if (priority !== 0) return priority;
    return left.id.localeCompare(right.id);
  }

  private specificity(rule: CandidateRule): number {
    if (rule.productVariantId) return 6;
    if (rule.productId) return 5;
    if (rule.commune) return 4;
    if (rule.wilayaId) return 3;
    if (rule.deliveryMode) return 2;
    return 1;
  }

  private resolveLine(
    productId: string,
    productVariantId: string,
    rule: CandidateRule,
  ): ResolvedShippingLine {
    if (rule.calculationStrategy !== PricingCalculationStrategy.FLAT) {
      throw new BadRequestException('Unsupported shipping pricing calculation strategy');
    }

    const components = [
      rule.basePrice,
      rule.codFee,
      rule.insuranceFee,
      rule.surcharge,
      rule.fuelSurcharge,
      rule.remoteAreaFee,
    ];
    if (components.some((component) => component.isNegative())) {
      throw new BadRequestException('Shipping pricing components cannot be negative');
    }

    if (rule.isFreeShipping) {
      return {
        productId,
        productVariantId,
        ruleId: rule.id,
        amount: new Prisma.Decimal(0),
        explicitFreeShipping: true,
      };
    }

    const amount = components.reduce(
      (sum, component) => sum.plus(component),
      new Prisma.Decimal(0),
    );
    if (amount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Zero shipping requires explicit free-shipping intent');
    }

    return {
      productId,
      productVariantId,
      ruleId: rule.id,
      amount,
      explicitFreeShipping: false,
    };
  }

  private normalizeCurrency(currency: string): string {
    const normalized = currency?.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(normalized ?? '')) {
      throw new BadRequestException('Invalid shipping currency');
    }
    return normalized;
  }

  private normalizeCommune(commune?: string | null): string | undefined {
    const normalized = commune?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-DZ');
    return normalized || undefined;
  }
}
