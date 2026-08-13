import { Inject, Injectable, Logger } from "@nestjs/common";
import { OutboxEventStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  AmosEventEnvelope,
  OUTBOX_DISPATCHER,
  OutboxDispatcher,
} from "./outbox.types";
import { safePersistedErrorMessage } from "../../common/security/safe-persisted-error";

@Injectable()
export class OutboxProcessor {
  private readonly logger = new Logger(OutboxProcessor.name);
  readonly maxAttempts = 5;
  readonly processingLeaseMs = 5 * 60 * 1000;
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OUTBOX_DISPATCHER) private readonly dispatcher: OutboxDispatcher,
  ) {}
  async process(eventId: string): Promise<boolean> {
    const claimTime = new Date();
    const staleBefore = new Date(claimTime.getTime() - this.processingLeaseMs);
    const claimed = await this.prisma.outboxEvent.updateMany({
      where: {
        id: eventId,
        attempts: { lt: this.maxAttempts },
        OR: [
          {
            status: OutboxEventStatus.PENDING,
            availableAt: { lte: claimTime },
          },
          {
            status: OutboxEventStatus.PROCESSING,
            updatedAt: { lt: staleBefore },
          },
        ],
      },
      data: {
        status: OutboxEventStatus.PROCESSING,
        attempts: { increment: 1 },
        updatedAt: claimTime,
      },
    });
    if (claimed.count !== 1) {
      // A worker that died during its final allowed attempt leaves PROCESSING.
      // Once that lease expires, persist the terminal outcome without starting
      // an unapproved sixth delivery attempt.
      await this.prisma.outboxEvent.updateMany({
        where: {
          id: eventId,
          status: OutboxEventStatus.PROCESSING,
          attempts: { gte: this.maxAttempts },
          updatedAt: { lt: staleBefore },
        },
        data: {
          status: OutboxEventStatus.DEAD_LETTER,
          lastError: "Processing lease expired after final allowed attempt",
        },
      });
      return false;
    }
    const event = await this.prisma.outboxEvent.findUniqueOrThrow({
      where: { id: eventId },
    });
    const envelope: AmosEventEnvelope = {
      eventId: event.id,
      eventType: event.eventType,
      eventVersion: event.version,
      occurredAt: event.createdAt.toISOString(),
      tenantId: event.tenantId,
      storeId: event.storeId ?? undefined,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      correlationId: event.correlationId ?? undefined,
      causationId: event.causationId ?? undefined,
      payload: event.payload as Record<string, unknown>,
    };
    try {
      await this.dispatcher.dispatch(envelope);
      const processed = await this.prisma.outboxEvent.updateMany({
        where: {
          id: event.id,
          status: OutboxEventStatus.PROCESSING,
          attempts: event.attempts,
          updatedAt: claimTime,
        },
        data: {
          status: OutboxEventStatus.PROCESSED,
          processedAt: new Date(),
          lastError: null,
        },
      });
      return processed.count === 1;
    } catch (error: any) {
      // attempts is incremented when a claim starts. Therefore maxAttempts = 5
      // permits five real dispatcher calls and dead-letters only failure #5.
      const dead = event.attempts >= this.maxAttempts;
      const delay = Math.min(60000 * 2 ** event.attempts, 3600000);
      await this.prisma.outboxEvent.updateMany({
        where: {
          id: event.id,
          status: OutboxEventStatus.PROCESSING,
          attempts: event.attempts,
          updatedAt: claimTime,
        },
        data: {
          status: dead
            ? OutboxEventStatus.DEAD_LETTER
            : OutboxEventStatus.PENDING,
          availableAt: dead ? undefined : new Date(Date.now() + delay),
          lastError: safePersistedErrorMessage(error, "Unknown delivery error"),
        },
      });
      this.logger.warn(`Outbox event ${event.id} delivery failed`);
      return false;
    }
  }
}
