import { ShippingWebhookContext } from '../context/shipping-webhook.context';
import { ProviderWebhookEvent } from '../models/provider-webhook-event.model';

/**
 * Provider-specific webhook parser.
 * Responsible for:
 * 1. Validating that the raw payload is structurally correct for this provider.
 * 2. Parsing the raw payload into one or more normalized ProviderWebhookEvents.
 *
 * The parser MUST NOT contain lifecycle logic or state mutation.
 * It is purely a translation boundary.
 */
export interface ProviderWebhookParser {
  readonly providerCode: string;
  validate(context: ShippingWebhookContext): boolean;
  parse(context: ShippingWebhookContext): ProviderWebhookEvent[];
}
