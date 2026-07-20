import { OrderLifecycleState } from '../enums/order-lifecycle-state.enum';

export class OrderLifecycleException extends Error {
  constructor(
    public readonly orderId: string,
    public readonly fromState: OrderLifecycleState | null,
    public readonly toState: OrderLifecycleState,
    message: string,
  ) {
    super(`[OrderLifecycle] Order ${orderId}: Cannot transition from ${fromState || 'null'} to ${toState}. ${message}`);
    this.name = 'OrderLifecycleException';
  }
}
