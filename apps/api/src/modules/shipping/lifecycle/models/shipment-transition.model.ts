import { ShipmentLifecycleState } from '../enums/shipment-lifecycle-state.enum';

export interface ShipmentTransition {
  readonly fromState: ShipmentLifecycleState | null; // null for initial creation
  readonly toState: ShipmentLifecycleState;
  readonly reason?: string;
  readonly providerCode?: string;
  readonly timestamp: Date;
}
