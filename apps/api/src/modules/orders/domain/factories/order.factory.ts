import { Order, OrderAddress } from '../entities/order.entity';
import { OrderItem } from '../entities/order-item.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { OrderSource } from '../enums/order-source.enum';
import { OrderPriority } from '../enums/order-priority.enum';
import {
  OrderMoneyUtils,
  OrderFinancialSummaryUtils,
  OrderMoney,
} from '../models/order-financial-summary.model';
import { OrderValidationException } from '../exceptions/order.exceptions';

export interface CreateOrderInput {
  readonly tenantId: string;
  readonly customerId: string;
  readonly deliveryAddress: OrderAddress;
  readonly billingAddress?: OrderAddress;
  readonly items: CreateOrderItemInput[];
  readonly source: OrderSource;
  readonly priority?: OrderPriority;
  readonly externalReference?: string;
  readonly notes?: string;
  readonly tags?: string[];
  readonly metadata?: Record<string, unknown>;
}

export interface CreateOrderItemInput {
  readonly productId: string;
  readonly variantId?: string;
  readonly skuSnapshot: string;
  readonly productNameSnapshot: string;
  readonly quantity: number;
  readonly unitPrice: OrderMoney;
  readonly discount?: OrderMoney;
  readonly tax?: OrderMoney;
  readonly weight?: number;
  readonly metadata?: Record<string, unknown>;
}

/**
 * OrderFactory — pure domain factory for creating Order aggregates.
 *
 * Responsible for:
 * 1. Validating creation input.
 * 2. Orchestrating aggregate construction.
 *
 * All monetary calculations are delegated to the Financial Summary
 * and Money value objects. The factory does NOT own calculation logic.
 *
 * This factory is a pure Domain Service. It performs NO persistence,
 * NO I/O, and NO infrastructure calls.
 */
export class OrderFactory {
  public create(id: string, input: CreateOrderInput): Order {
    this.validate(input);

    const currency = input.items[0]?.unitPrice.currency || 'DZD';
    const items = this.buildItems(id, input.items, currency);
    const financialSummary = OrderFinancialSummaryUtils.fromItems(items, currency);

    const order: Order = {
      id,
      tenantId: input.tenantId,
      externalReference: input.externalReference,
      customerId: input.customerId,
      deliveryAddress: input.deliveryAddress,
      billingAddress: input.billingAddress,
      items,
      status: OrderStatus.DRAFT,
      source: input.source,
      priority: input.priority || OrderPriority.NORMAL,
      financialSummary,
      notes: input.notes,
      tags: input.tags || [],
      metadata: input.metadata,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return order;
  }

  private validate(input: CreateOrderInput): void {
    const violations: string[] = [];

    if (!input.tenantId) violations.push('tenantId is required.');
    if (!input.customerId) violations.push('customerId is required.');
    if (!input.deliveryAddress) violations.push('deliveryAddress is required.');
    if (!input.items || input.items.length === 0) violations.push('At least one item is required.');

    if (violations.length > 0) {
      throw new OrderValidationException('Invalid order input.', violations);
    }
  }

  private buildItems(orderId: string, inputs: CreateOrderItemInput[], currency: string): OrderItem[] {
    return inputs.map((input, index) => {
      const discount = input.discount || OrderMoneyUtils.zero(currency);
      const tax = input.tax || OrderMoneyUtils.zero(currency);
      const subtotal = OrderMoneyUtils.computeItemSubtotal(input.unitPrice, input.quantity, discount, tax);

      return {
        id: `${orderId}-item-${index}`,
        orderId,
        productId: input.productId,
        variantId: input.variantId,
        skuSnapshot: input.skuSnapshot,
        productNameSnapshot: input.productNameSnapshot,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        discount,
        tax,
        subtotal,
        weight: input.weight,
        metadata: input.metadata,
      };
    });
  }
}
