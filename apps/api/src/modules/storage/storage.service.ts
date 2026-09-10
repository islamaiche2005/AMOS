import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageDriver } from '@prisma/client';
import { StorageProvider } from './storage.interface';
import { LocalStorageProvider } from './providers/local.storage';
import { S3StorageProvider } from './providers/s3.storage';
import { R2StorageProvider } from './providers/r2.storage';
import { MinioStorageProvider } from './providers/minio.storage';

@Injectable()
export class StorageService {
  private readonly defaultDriver: StorageDriver;

  constructor(
    private readonly configService: ConfigService,
    private readonly localStorageProvider: LocalStorageProvider,
    private readonly s3StorageProvider: S3StorageProvider,
    private readonly r2StorageProvider: R2StorageProvider,
    private readonly minioStorageProvider: MinioStorageProvider,
  ) {
    const driverStr = this.configService.get<string>('STORAGE_DRIVER', 'LOCAL').toUpperCase();
    this.defaultDriver = StorageDriver[driverStr as keyof typeof StorageDriver] || StorageDriver.LOCAL;
  }

  private getProvider(driver: StorageDriver): StorageProvider {
    switch (driver) {
      case StorageDriver.LOCAL:
        return this.localStorageProvider;
      case StorageDriver.S3:
        return this.s3StorageProvider;
      case StorageDriver.R2:
        return this.r2StorageProvider;
      case StorageDriver.MINIO:
        return this.minioStorageProvider;
      default:
        throw new InternalServerErrorException(`Storage driver ${driver} is not supported`);
    }
  }

  getDefaultDriver(): StorageDriver {
    return this.defaultDriver;
  }

  async upload(buffer: Buffer, path: string, driver: StorageDriver = this.defaultDriver): Promise<void> {
    return this.getProvider(driver).upload(buffer, path);
  }

  async delete(path: string, driver: StorageDriver = this.defaultDriver): Promise<void> {
    return this.getProvider(driver).delete(path);
  }

  async exists(path: string, driver: StorageDriver = this.defaultDriver): Promise<boolean> {
    return this.getProvider(driver).exists(path);
  }

  getUrl(path: string, driver: StorageDriver = this.defaultDriver): string {
    return this.getProvider(driver).getUrl(path);
  }

  async copy(source: string, destination: string, driver: StorageDriver = this.defaultDriver): Promise<void> {
    return this.getProvider(driver).copy(source, destination);
  }

  async move(source: string, destination: string, driver: StorageDriver = this.defaultDriver): Promise<void> {
    return this.getProvider(driver).move(source, destination);
  }
}
