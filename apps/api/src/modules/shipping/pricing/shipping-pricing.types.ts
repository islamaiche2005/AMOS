import { Prisma, ShippingPricingDeliveryMode } from '@prisma/client';

export interface ShippingPricingLine {
  productId: string;
  productVariantId: string;
  quantity: number;
}

export interface ShippingPricingResolutionContext {
  tenantId: string;
  storeId: string;
  items: ShippingPricingLine[];
  wilayaId: string;
  commune?: string;
  deliveryMode: ShippingPricingDeliveryMode;
  storeShippingProviderId?: string;
  currency: string;
}

export interface ResolvedShippingLine {
  productId: string;
  productVariantId: string;
  ruleId: string;
  amount: Prisma.Decimal;
  explicitFreeShipping: boolean;
}

export interface ShippingPricingResolution {
  amount: Prisma.Decimal;
  currency: string;
  explicitFreeShipping: boolean;
  lines: ResolvedShippingLine[];
}
