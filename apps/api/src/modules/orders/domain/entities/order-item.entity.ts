import { OrderMoney } from '../models/order-financial-summary.model';

/**
 * OrderItem — immutable snapshot of a product at the time of ordering.
 *
 * SKU and product name are snapshots to preserve historical accuracy.
 * They MUST NOT be derived from live product catalog data after creation.
 */
export interface OrderItem {
  readonly id: string;
  readonly orderId: string;
  readonly productId: string;
  readonly variantId?: string;
  readonly skuSnapshot: string;
  readonly productNameSnapshot: string;
  readonly quantity: number;
  readonly unitPrice: OrderMoney;
  readonly discount: OrderMoney;
  readonly tax: OrderMoney;
  readonly subtotal: OrderMoney;
  readonly weight?: number; // grams
  readonly metadata?: Record<string, unknown>;
}
