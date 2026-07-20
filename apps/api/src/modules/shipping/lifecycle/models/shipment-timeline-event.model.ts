import { ShipmentLifecycleState } from '../enums/shipment-lifecycle-state.enum';

export interface ShipmentTimelineEvent {
  readonly shipmentId: string;
  readonly previousState: ShipmentLifecycleState | null;
  readonly newState: ShipmentLifecycleState;
  readonly timestamp: Date;
  readonly provider: string; // The provider that triggered it, e.g., ECOTRACK, SYSTEM
  readonly message?: string;
}
