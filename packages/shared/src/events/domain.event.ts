import { BaseEvent } from './base.event';

/**
 * Domain Events are used to model something that has happened in the domain.
 * They are typically published from within an aggregate root and handled in the same process.
 */
export abstract class DomainEvent extends BaseEvent {
  // Domain specific marker
}
