import { Injectable, NotImplementedException } from '@nestjs/common';
import { StorageProvider } from '../storage.interface';

@Injectable()
export class MinioStorageProvider implements StorageProvider {
  async upload(_buffer: Buffer, _path: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.upload is not implemented yet');
  }

  async delete(_path: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.delete is not implemented yet');
  }

  async exists(_path: string): Promise<boolean> {
    throw new NotImplementedException('MinioStorageProvider.exists is not implemented yet');
  }

  getUrl(_path: string): string {
    throw new NotImplementedException('MinioStorageProvider.getUrl is not implemented yet');
  }

  async copy(_source: string, _destination: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.copy is not implemented yet');
  }

  async move(_source: string, _destination: string): Promise<void> {
    throw new NotImplementedException('MinioStorageProvider.move is not implemented yet');
  }
}
