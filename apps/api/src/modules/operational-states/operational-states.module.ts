import { Module } from '@nestjs/common';
import { OperationalStateTransitionsService } from './operational-state-transitions.service';
import { OutboxModule } from '../outbox/outbox.module';
@Module({ imports: [OutboxModule], providers: [OperationalStateTransitionsService], exports: [OperationalStateTransitionsService] })
export class OperationalStatesModule {}
