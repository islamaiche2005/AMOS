import { BaseEvent } from './base.event';

/**
 * Application Events signal higher-level application actions (e.g. UserSignedUp, OrderPlaced).
 * They are often used to trigger background processes, emails, or cross-module interactions.
 */
export abstract class ApplicationEvent extends BaseEvent {
  // Application specific marker
}
