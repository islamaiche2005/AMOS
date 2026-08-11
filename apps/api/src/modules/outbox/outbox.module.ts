import { Module } from "@nestjs/common";
import { OutboxService } from "./outbox.service";
import { OutboxProcessor } from "./outbox.processor";
import { OUTBOX_DISPATCHER } from "./outbox.types";
@Module({
  providers: [
    OutboxService,
    OutboxProcessor,
    {
      provide: OUTBOX_DISPATCHER,
      useValue: { dispatch: async () => undefined },
    },
  ],
  exports: [OutboxService, OutboxProcessor],
})
export class OutboxModule {}
