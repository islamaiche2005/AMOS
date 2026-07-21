import { Injectable, NotImplementedException } from '@nestjs/common';
import { StorageProvider } from '../storage.interface';

@Injectable()
export class S3StorageProvider implements StorageProvider {
  async upload(buffer: Buffer, path: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.upload is not implemented yet');
  }

  async delete(path: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.delete is not implemented yet');
  }

  async exists(path: string): Promise<boolean> {
    throw new NotImplementedException('S3StorageProvider.exists is not implemented yet');
  }

  getUrl(path: string): string {
    throw new NotImplementedException('S3StorageProvider.getUrl is not implemented yet');
  }

  async copy(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.copy is not implemented yet');
  }

  async move(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.move is not implemented yet');
  }
}
