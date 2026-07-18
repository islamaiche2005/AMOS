import { IdGenerator } from '../utils/id-generator';
import { Clock } from '../utils/clock';

export abstract class BaseEvent {
  public readonly eventId: string;
  public readonly timestamp: string;
  public readonly eventName: string;
  public readonly eventVersion: string;

  constructor(
    public readonly correlationId: string,
    public readonly tenantId: string | undefined,
    public readonly source: string,
    public readonly metadata?: Record<string, any>,
    eventName?: string,
    eventVersion: string = '1.0'
  ) {
    this.eventId = IdGenerator.generate();
    this.timestamp = Clock.isoString();
    this.eventName = eventName || this.constructor.name;
    this.eventVersion = eventVersion;
  }
}
