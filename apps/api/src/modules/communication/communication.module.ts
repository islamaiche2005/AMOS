import { Module } from '@nestjs/common';
import { CommunicationService } from './communication.service';
import { CommunicationEngineService } from './communication-engine.service';
import { CommunicationController } from './communication.controller';
import { CommunicationTemplatesController } from './templates.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [CommunicationController, CommunicationTemplatesController],
  providers: [CommunicationService, CommunicationEngineService],
  exports: [CommunicationService, CommunicationEngineService],
})
export class CommunicationModule {}
