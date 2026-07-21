export interface OrderTimelineEvent {
  readonly orderId: string;
  readonly eventType: string;
  readonly previousValue?: string;
  readonly newValue?: string;
  readonly timestamp: Date;
  readonly actor: string; // SYSTEM, USER:<id>, PROVIDER:<code>
  readonly message?: string;
  readonly metadata?: Record<string, unknown>;
}
