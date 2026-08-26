import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { OutboxModule } from '../outbox/outbox.module';
import { ReturnOperationsController } from './return-operations.controller';
import { ReturnOperationsService } from './return-operations.service';

@Module({
  imports: [InventoryModule, OutboxModule],
  controllers: [ReturnOperationsController],
  providers: [ReturnOperationsService],
  exports: [ReturnOperationsService],
})
export class ReturnsModule {}
