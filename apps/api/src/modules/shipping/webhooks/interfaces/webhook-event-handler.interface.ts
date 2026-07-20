import { ProviderWebhookEvent } from '../models/provider-webhook-event.model';
import { ShipmentTimelineEvent } from '../../lifecycle/models/shipment-timeline-event.model';

/**
 * Application-layer abstraction for webhook event handling.
 *
 * The ShippingWebhookEngine delegates normalized events to this interface
 * rather than invoking the ShipmentLifecycleService directly.
 *
 * The Application Layer implementation is responsible for:
 * 1. Resolving the current shipment state from the repository.
 * 2. Constructing the ShipmentTransition.
 * 3. Invoking ShipmentLifecycleService.applyTransition().
 * 4. Persisting the resulting timeline event.
 * 5. Publishing domain events if needed.
 */
export interface WebhookEventHandler {
  handleProviderEvent(event: ProviderWebhookEvent): Promise<ShipmentTimelineEvent>;
}
