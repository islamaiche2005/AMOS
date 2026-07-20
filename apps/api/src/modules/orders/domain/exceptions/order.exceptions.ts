import { OrderStatus } from '../enums/order-status.enum';

export class OrderException extends Error {
  constructor(
    message: string,
    public readonly orderId?: string,
  ) {
    super(`[Order] ${orderId ? `Order ${orderId}: ` : ''}${message}`);
    this.name = 'OrderException';
  }
}

export class OrderNotFoundException extends OrderException {
  constructor(orderId: string) {
    super(`Order not found.`, orderId);
    this.name = 'OrderNotFoundException';
  }
}

export class OrderStatusTransitionException extends OrderException {
  constructor(
    orderId: string,
    public readonly fromStatus: OrderStatus,
    public readonly toStatus: OrderStatus,
  ) {
    super(`Cannot transition from ${fromStatus} to ${toStatus}.`, orderId);
    this.name = 'OrderStatusTransitionException';
  }
}

export class OrderValidationException extends OrderException {
  constructor(
    message: string,
    public readonly violations: string[],
    orderId?: string,
  ) {
    super(`Validation failed: ${message}`, orderId);
    this.name = 'OrderValidationException';
  }
}

export class OrderItemException extends OrderException {
  constructor(
    message: string,
    orderId: string,
    public readonly itemId?: string,
  ) {
    super(`Item error: ${message}`, orderId);
    this.name = 'OrderItemException';
  }
}
