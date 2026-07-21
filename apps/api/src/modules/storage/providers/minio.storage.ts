import { Injectable, NotImplementedException } from '@nestjs/common';
import { StorageProvider } from '../storage.interface';

@Injectable()
export class MinioStorageProvider implements StorageProvider {
  async upload(buffer: Buffer, path: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.upload is not implemented yet');
  }

  async delete(path: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.delete is not implemented yet');
  }

  async exists(path: string): Promise<boolean> {
    throw new NotImplementedException('MinioStorageProvider.exists is not implemented yet');
  }

  getUrl(path: string): string {
    throw new NotImplementedException('MinioStorageProvider.getUrl is not implemented yet');
  }

  async copy(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.copy is not implemented yet');
  }

  async move(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.move is not implemented yet');
  }
}
