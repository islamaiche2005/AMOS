import { OrderLifecycleState } from '../enums/order-lifecycle-state.enum';
import { OrderTransition } from '../models/order-transition.model';
import { OrderTimelineEvent } from '../../domain/models/order-timeline-event.model';

export interface OrderLifecycleService {
  canTransition(fromState: OrderLifecycleState | null, toState: OrderLifecycleState): boolean;
  applyTransition(orderId: string, transition: OrderTransition): OrderTimelineEvent;
}
