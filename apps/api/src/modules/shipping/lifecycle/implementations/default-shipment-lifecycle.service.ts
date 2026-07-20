import { ShipmentLifecycleState } from '../enums/shipment-lifecycle-state.enum';
import { ShipmentLifecycleException } from '../exceptions/shipment-lifecycle.exception';
import { ShipmentLifecycleService } from '../interfaces/shipment-lifecycle-service.interface';
import { ShipmentTimelineEvent } from '../models/shipment-timeline-event.model';
import { ShipmentTransition } from '../models/shipment-transition.model';

export class DefaultShipmentLifecycleService implements ShipmentLifecycleService {
  // Define valid transitions. Key = fromState, Values = allowed toStates.
  // null = initial creation.
  private readonly validTransitions: Map<ShipmentLifecycleState | null, Set<ShipmentLifecycleState>> = new Map([
    [null, new Set([ShipmentLifecycleState.CREATED])],
    [ShipmentLifecycleState.CREATED, new Set([ShipmentLifecycleState.CONFIRMED, ShipmentLifecycleState.CANCELLED])],
    [ShipmentLifecycleState.CONFIRMED, new Set([ShipmentLifecycleState.PICKED_UP, ShipmentLifecycleState.CANCELLED])],
    [ShipmentLifecycleState.PICKED_UP, new Set([ShipmentLifecycleState.IN_TRANSIT, ShipmentLifecycleState.DELIVERY_FAILED])],
    [ShipmentLifecycleState.IN_TRANSIT, new Set([ShipmentLifecycleState.OUT_FOR_DELIVERY, ShipmentLifecycleState.DELIVERY_FAILED])],
    [ShipmentLifecycleState.OUT_FOR_DELIVERY, new Set([ShipmentLifecycleState.DELIVERED, ShipmentLifecycleState.DELIVERY_FAILED])],
    [ShipmentLifecycleState.DELIVERED, new Set([ShipmentLifecycleState.RETURN_REQUESTED])],
    [ShipmentLifecycleState.DELIVERY_FAILED, new Set([ShipmentLifecycleState.RETURN_REQUESTED, ShipmentLifecycleState.OUT_FOR_DELIVERY])], // Retry delivery
    [ShipmentLifecycleState.RETURN_REQUESTED, new Set([ShipmentLifecycleState.RETURN_IN_TRANSIT])],
    [ShipmentLifecycleState.RETURN_IN_TRANSIT, new Set([ShipmentLifecycleState.RETURNED])],
    [ShipmentLifecycleState.RETURNED, new Set()],
    [ShipmentLifecycleState.CANCELLED, new Set()],
  ]);

  public canTransition(fromState: ShipmentLifecycleState | null, toState: ShipmentLifecycleState): boolean {
    const allowedStates = this.validTransitions.get(fromState);
    if (!allowedStates) {
      return false;
    }
    return allowedStates.has(toState);
  }

  public async applyTransition(shipmentId: string, transition: ShipmentTransition): Promise<ShipmentTimelineEvent> {
    if (!this.canTransition(transition.fromState, transition.toState)) {
      throw new ShipmentLifecycleException(
        shipmentId,
        transition.fromState,
        transition.toState,
        'Invalid state transition.'
      );
    }

    // Create the timeline event
    const event: ShipmentTimelineEvent = {
      shipmentId,
      previousState: transition.fromState,
      newState: transition.toState,
      timestamp: transition.timestamp,
      provider: transition.providerCode || 'SYSTEM',
      message: transition.reason,
    };

    // This service is a pure Domain Service.
    // Persistence (database updates) and Domain Event publishing 
    // must be handled by the Application Layer, not here.

    return event;
  }
}
