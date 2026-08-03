export interface OrderMoney {
  readonly amount: number;
  readonly currency: string;
}

export const OrderMoneyUtils = {
  zero(currency: string): OrderMoney {
    return { amount: 0, currency };
  },

  /**
   * Compute item subtotal: (unitPrice * quantity) - discount + tax
   */
  computeItemSubtotal(
    unitPrice: OrderMoney,
    quantity: number,
    discount: OrderMoney,
    tax: OrderMoney,
  ): OrderMoney {
    const amount = (unitPrice.amount * quantity) - discount.amount + tax.amount;
    return { amount, currency: unitPrice.currency };
  },
};

export interface OrderFinancialSummary {
  readonly subtotal: OrderMoney;
  readonly discount: OrderMoney;
  readonly tax: OrderMoney;
  readonly shippingCost: OrderMoney;
  readonly additionalFees: OrderMoney;
  readonly grandTotal: OrderMoney;
}

export interface OrderItemFinancialInput {
  readonly unitPrice: OrderMoney;
  readonly quantity: number;
  readonly discount: OrderMoney;
  readonly tax: OrderMoney;
}

export const OrderFinancialSummaryUtils = {
  /**
   * Compute the aggregate financial summary from a collection of item financials.
   * All monetary calculation logic is owned here — not in the factory.
   */
  fromItems(items: OrderItemFinancialInput[], currency: string): OrderFinancialSummary {
    const zero = OrderMoneyUtils.zero(currency);

    const subtotal = items.reduce((sum, item) => sum + (item.unitPrice.amount * item.quantity), 0);
    const discount = items.reduce((sum, item) => sum + item.discount.amount, 0);
    const tax = items.reduce((sum, item) => sum + item.tax.amount, 0);
    const grandTotal = subtotal - discount + tax;

    return {
      subtotal: { amount: subtotal, currency },
      discount: { amount: discount, currency },
      tax: { amount: tax, currency },
      shippingCost: zero, // Set by Application Layer when shipment is assigned
      additionalFees: zero, // Set by Application Layer
      grandTotal: { amount: grandTotal, currency },
    };
  },
};
