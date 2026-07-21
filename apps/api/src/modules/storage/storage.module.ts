import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { LocalStorageProvider } from './providers/local.storage';
import { S3StorageProvider } from './providers/s3.storage';
import { R2StorageProvider } from './providers/r2.storage';
import { MinioStorageProvider } from './providers/minio.storage';

@Module({
  providers: [
    StorageService,
    LocalStorageProvider,
    S3StorageProvider,
    R2StorageProvider,
    MinioStorageProvider,
  ],
  exports: [StorageService],
})
export class StorageModule {}
