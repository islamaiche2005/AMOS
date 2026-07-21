import { OrderLifecycleState } from '../enums/order-lifecycle-state.enum';

export interface OrderTransition {
  readonly fromState: OrderLifecycleState | null;
  readonly toState: OrderLifecycleState;
  readonly reason?: string;
  readonly actor: string; // SYSTEM, USER:<id>, PROVIDER:<code>
  readonly timestamp: Date;
}
