import { ShipmentLifecycleState } from '../enums/shipment-lifecycle-state.enum';
import { ShipmentTimelineEvent } from '../models/shipment-timeline-event.model';
import { ShipmentTransition } from '../models/shipment-transition.model';

export interface ShipmentLifecycleService {
  canTransition(fromState: ShipmentLifecycleState | null, toState: ShipmentLifecycleState): boolean;
  applyTransition(shipmentId: string, transition: ShipmentTransition): Promise<ShipmentTimelineEvent>;
}
