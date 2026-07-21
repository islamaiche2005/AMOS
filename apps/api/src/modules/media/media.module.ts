import { Module } from '@nestjs/common';
import { MediaService } from './media.service';
import { ImageProcessorService } from './pipelines/image-processor.service';
import { StorageModule } from '../storage/storage.module';
import { MediaController } from './media.controller';

@Module({
  imports: [StorageModule],
  controllers: [MediaController],
  providers: [MediaService, ImageProcessorService],
  exports: [MediaService],
})
export class MediaModule {}
