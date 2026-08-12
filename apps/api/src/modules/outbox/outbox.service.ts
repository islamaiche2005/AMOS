import { Injectable } from "@nestjs/common";
import { createHash, randomUUID } from "crypto";
import { AmosEventEnvelope } from "./outbox.types";
import { sanitizeSensitiveData } from "../../common/security/sensitive-data-sanitizer";

@Injectable()
export class OutboxService {
  build<T>(
    input: Omit<AmosEventEnvelope<T>, "eventId" | "occurredAt"> &
      Partial<Pick<AmosEventEnvelope<T>, "eventId" | "occurredAt">>,
  ): AmosEventEnvelope<T> {
    return {
      ...input,
      eventId: input.eventId ?? randomUUID(),
      occurredAt: input.occurredAt ?? new Date().toISOString(),
      eventVersion: input.eventVersion ?? 1,
    };
  }
  async write(tx: any, event: AmosEventEnvelope) {
    const safePayload = sanitizeSensitiveData(event.payload);
    const payloadHash = createHash("sha256")
      .update(JSON.stringify(safePayload))
      .digest("hex");
    return tx.outboxEvent.create({
      data: {
        id: event.eventId,
        tenantId: event.tenantId,
        storeId: event.storeId,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        version: event.eventVersion,
        payload: safePayload,
        payloadHash,
        correlationId: event.correlationId,
        causationId: event.causationId,
      },
    });
  }
}
