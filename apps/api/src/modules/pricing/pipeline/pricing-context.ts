export interface OrderItemContext {
  productId: string;
  productVariantId: string;
  quantity: number;
  unitPrice: number; // Base price from DB
  totalPrice: number; // Base total (unitPrice * quantity)
  discountAmount: number; // Item level discount amount
  finalPrice: number; // After item discounts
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
  
  // Computed values
  subtotal: number;
  shippingCost: number;
  discountTotal: number;
  couponDiscount: number;
  taxTotal: number;
  grandTotal: number;

  // Track applied rules/coupons
  appliedCouponId?: string;
  appliedPromotionIds: string[];
}
