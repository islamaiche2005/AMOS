import { randomUUID } from 'crypto';

export interface BaseEventMetadata {
  [key: string]: any;
}

export abstract class BaseEvent<T = any> {
  public readonly eventId: string;
  public readonly timestamp: Date;

  constructor(
    public readonly eventName: string,
    public readonly eventVersion: string,
    public readonly tenantId: string,
    public readonly source: string,
    public readonly payload: T,
    public readonly metadata?: BaseEventMetadata,
  ) {
    this.eventId = randomUUID();
    this.timestamp = new Date();
  }
}
