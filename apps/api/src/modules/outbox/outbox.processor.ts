import { Inject, Injectable, Logger } from "@nestjs/common";
import { OutboxEventStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  AmosEventEnvelope,
  OUTBOX_DISPATCHER,
  OutboxDispatcher,
} from "./outbox.types";

@Injectable()
export class OutboxProcessor {
  private readonly logger = new Logger(OutboxProcessor.name);
  readonly maxAttempts = 5;
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OUTBOX_DISPATCHER) private readonly dispatcher: OutboxDispatcher,
  ) {}
  async process(eventId: string): Promise<boolean> {
    const claimed = await this.prisma.outboxEvent.updateMany({
      where: {
        id: eventId,
        status: OutboxEventStatus.PENDING,
        availableAt: { lte: new Date() },
      },
      data: {
        status: OutboxEventStatus.PROCESSING,
        attempts: { increment: 1 },
      },
    });
    if (claimed.count !== 1) return false;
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
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: OutboxEventStatus.PROCESSED,
          processedAt: new Date(),
          lastError: null,
        },
      });
      return true;
    } catch (error: any) {
      const dead = event.attempts + 1 >= this.maxAttempts;
      const delay = Math.min(60000 * 2 ** event.attempts, 3600000);
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: dead
            ? OutboxEventStatus.DEAD_LETTER
            : OutboxEventStatus.PENDING,
          availableAt: dead ? undefined : new Date(Date.now() + delay),
          lastError: error?.message ?? "Unknown delivery error",
        },
      });
      this.logger.warn(`Outbox event ${event.id} delivery failed`);
      return false;
    }
  }
}
