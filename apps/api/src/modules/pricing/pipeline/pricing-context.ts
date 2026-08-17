export interface OrderItemContext {
  productId: string;
  productVariantId: string;
  quantity: number;
  unitPrice: number; // Base price from DB
  totalPrice: number; // Base total (unitPrice * quantity)
  discountAmount: number; // Item level discount amount
  finalPrice: number; // After item discounts
}

import { DeliveryType, ShippingPricingDeliveryMode } from '@prisma/client';
import { ShippingPricingResolution } from '../../shipping/pricing/shipping-pricing.types';

export interface StoreShippingPricingContext {
  commune?: string;
  deliveryMode: ShippingPricingDeliveryMode;
  storeShippingProviderId?: string;
  currency: string;
}

export interface PricingContext {
  tenantId: string;
  customerId?: string;
  storeId: string;
  
  items: OrderItemContext[];
  
  // Input arguments
  couponId?: string;
  shippingMethodId?: string;
  wilayaId?: string;
  deliveryType?: DeliveryType;
  storeShippingPricing?: StoreShippingPricingContext;
  
  // Computed values
  subtotal: number;
  shippingCost: number;
  discountTotal: number;
  couponDiscount: number;
  taxTotal: number;
  grandTotal: number;
  freeShippingApplied?: boolean;
  shippingResolution?: ShippingPricingResolution;

  // Track applied rules/coupons
  appliedCouponId?: string;
  appliedPromotionIds: string[];
}
