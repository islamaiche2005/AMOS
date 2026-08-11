export interface AmosEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  tenantId: string;
  storeId?: string;
  aggregateType: string;
  aggregateId: string;
  correlationId?: string;
  causationId?: string;
  actorId?: string;
  payload: T;
}
export const OUTBOX_DISPATCHER = "OUTBOX_DISPATCHER";
export interface OutboxDispatcher {
  dispatch(event: AmosEventEnvelope): Promise<void>;
}
