import { OrderLifecycleState } from '../enums/order-lifecycle-state.enum';
import { OrderLifecycleException } from '../exceptions/order-lifecycle.exception';
import { OrderLifecycleService } from '../interfaces/order-lifecycle-service.interface';
import { OrderTransition } from '../models/order-transition.model';
import { OrderTimelineEvent } from '../../domain/models/order-timeline-event.model';

/**
 * DefaultOrderLifecycleService — pure Domain Service.
 *
 * Responsibilities:
 * 1. Validate state transitions against the finite state machine.
 * 2. Apply valid transitions.
 * 3. Create immutable OrderTimelineEvent records.
 * 4. Reject invalid transitions with OrderLifecycleException.
 *
 * This service is a pure Domain Service.
 * Persistence (database updates) and Domain Event publishing
 * must be handled by the Application Layer, not here.
 */
export class DefaultOrderLifecycleService implements OrderLifecycleService {
  private readonly validTransitions: Map<OrderLifecycleState | null, Set<OrderLifecycleState>> = new Map([
    [null, new Set([OrderLifecycleState.DRAFT])],
    [OrderLifecycleState.DRAFT, new Set([OrderLifecycleState.PENDING_CONFIRMATION, OrderLifecycleState.CANCELLED])],
    [OrderLifecycleState.PENDING_CONFIRMATION, new Set([OrderLifecycleState.CONFIRMED, OrderLifecycleState.CANCELLED])],
    [OrderLifecycleState.CONFIRMED, new Set([OrderLifecycleState.PROCESSING, OrderLifecycleState.CANCELLED])],
    [OrderLifecycleState.PROCESSING, new Set([OrderLifecycleState.READY_FOR_SHIPMENT, OrderLifecycleState.CANCELLED])],
    [OrderLifecycleState.READY_FOR_SHIPMENT, new Set([OrderLifecycleState.SHIPPED, OrderLifecycleState.CANCELLED])],
    [OrderLifecycleState.SHIPPED, new Set([OrderLifecycleState.DELIVERED])],
    [OrderLifecycleState.DELIVERED, new Set([OrderLifecycleState.RETURN_REQUESTED])],
    [OrderLifecycleState.RETURN_REQUESTED, new Set([OrderLifecycleState.RETURNED])],
    [OrderLifecycleState.RETURNED, new Set()],
    [OrderLifecycleState.CANCELLED, new Set()],
  ]);

  public canTransition(fromState: OrderLifecycleState | null, toState: OrderLifecycleState): boolean {
    const allowedStates = this.validTransitions.get(fromState);
    if (!allowedStates) {
      return false;
    }
    return allowedStates.has(toState);
  }

  public applyTransition(orderId: string, transition: OrderTransition): OrderTimelineEvent {
    if (!this.canTransition(transition.fromState, transition.toState)) {
      throw new OrderLifecycleException(
        orderId,
        transition.fromState,
        transition.toState,
        'Invalid state transition.',
      );
    }

    // This service is a pure Domain Service.
    // Persistence (database updates) and Domain Event publishing
    // must be handled by the Application Layer, not here.

    const event: OrderTimelineEvent = {
      orderId,
      eventType: 'STATUS_CHANGE',
      previousValue: transition.fromState || undefined,
      newValue: transition.toState,
      timestamp: transition.timestamp,
      actor: transition.actor,
      message: transition.reason,
    };

    return event;
  }
}
