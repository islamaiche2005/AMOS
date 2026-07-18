import { BaseEvent } from './base.event';

/**
 * Integration Events are intended to be broadcasted to external systems or message brokers (e.g. Kafka, RabbitMQ).
 */
export abstract class IntegrationEvent extends BaseEvent {
  // Integration specific marker
}
