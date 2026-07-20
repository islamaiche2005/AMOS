import { ShippingWebhookContext } from '../context/shipping-webhook.context';
import { ProviderWebhookEvent } from '../models/provider-webhook-event.model';
import { ShipmentTimelineEvent } from '../../lifecycle/models/shipment-timeline-event.model';
import { ProviderWebhookParser } from './provider-webhook-parser.interface';

/**
 * Shipping Webhook interface.
 * Defines the contract for the central webhook processing engine.
 */
export interface ShippingWebhook {
  process(context: ShippingWebhookContext): Promise<ShipmentTimelineEvent[]>;
  registerParser(parser: ProviderWebhookParser): void;
}

// Re-export for convenience
export type { ProviderWebhookEvent, ShippingWebhookContext };

