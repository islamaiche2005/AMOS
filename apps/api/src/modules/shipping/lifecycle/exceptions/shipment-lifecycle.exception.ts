import { ShipmentLifecycleState } from '../enums/shipment-lifecycle-state.enum';

export class ShipmentLifecycleException extends Error {
  constructor(
    public readonly shipmentId: string,
    public readonly fromState: ShipmentLifecycleState | null,
    public readonly toState: ShipmentLifecycleState,
    message: string,
  ) {
    super(`[ShipmentLifecycle] Shipment ${shipmentId}: Cannot transition from ${fromState || 'null'} to ${toState}. ${message}`);
    this.name = 'ShipmentLifecycleException';
  }
}
