import { ShipmentLifecycleState } from '../../lifecycle/enums/shipment-lifecycle-state.enum';

/**
 * Normalized provider webhook event.
 * This is the canonical representation of any provider webhook payload
 * after parsing. Provider-specific event names MUST NOT leak past this boundary.
 */
export interface ProviderWebhookEvent {
  readonly providerCode: string;
  readonly providerShipmentId: string;
  readonly amosShipmentId?: string;
  readonly targetState: ShipmentLifecycleState;
  readonly providerTimestamp: Date;
  readonly rawEventType: string; // Original provider event name, for audit only
  readonly location?: string;
  readonly message?: string;
  readonly metadata?: Record<string, unknown>;
}
