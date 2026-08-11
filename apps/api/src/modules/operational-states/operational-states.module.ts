import { Module } from '@nestjs/common';
import { OperationalStateTransitionsService } from './operational-state-transitions.service';
@Module({ providers: [OperationalStateTransitionsService], exports: [OperationalStateTransitionsService] })
export class OperationalStatesModule {}
