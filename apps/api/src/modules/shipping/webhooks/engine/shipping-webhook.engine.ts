import { ShippingWebhook } from '../interfaces/shipping-webhook.interface';
import { ShippingWebhookContext } from '../context/shipping-webhook.context';
import { ProviderWebhookParser } from '../interfaces/provider-webhook-parser.interface';
import { ShipmentTimelineEvent } from '../../lifecycle/models/shipment-timeline-event.model';
import { WebhookEventHandler } from '../interfaces/webhook-event-handler.interface';
import {
  WebhookProviderNotFoundException,
  WebhookPayloadValidationException,
} from '../exceptions/shipping-webhook.exceptions';

/**
 * ShippingWebhookEngine
 *
 * Central, provider-agnostic webhook processor.
 * Flow:
 *   1. Identify provider from context
 *   2. Resolve registered parser
 *   3. Validate payload
 *   4. Parse into normalized ProviderWebhookEvent(s)
 *   5. Delegate each event to the Application Layer via WebhookEventHandler
 *   6. Return resulting timeline events
 *
 * This engine NEVER contains provider-specific business logic.
 * All provider knowledge lives in the ProviderWebhookParser implementations.
 *
 * This engine NEVER invokes domain services directly.
 * It depends on an application-layer abstraction (WebhookEventHandler).
 */
export class ShippingWebhookEngine implements ShippingWebhook {
  private readonly parsers: Map<string, ProviderWebhookParser> = new Map();

  constructor(
    private readonly eventHandler: WebhookEventHandler,
  ) {}

  public registerParser(parser: ProviderWebhookParser): void {
    this.parsers.set(parser.providerCode, parser);
  }

  public async process(context: ShippingWebhookContext): Promise<ShipmentTimelineEvent[]> {
    // 1. Resolve parser for this provider
    const parser = this.parsers.get(context.providerCode);
    if (!parser) {
      throw new WebhookProviderNotFoundException(context.providerCode);
    }

    // 2. Validate payload structure
    const isValid = parser.validate(context);
    if (!isValid) {
      throw new WebhookPayloadValidationException(
        context.providerCode,
        'Payload failed structural validation.',
      );
    }

    // 3. Parse into normalized domain events
    const providerEvents = parser.parse(context);

    // 4. Delegate each event to the Application Layer
    const timelineEvents: ShipmentTimelineEvent[] = [];

    for (const event of providerEvents) {
      const timelineEvent = await this.eventHandler.handleProviderEvent(event);
      timelineEvents.push(timelineEvent);
    }

    return timelineEvents;
  }
}
