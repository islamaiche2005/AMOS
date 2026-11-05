import { Injectable, NotImplementedException } from '@nestjs/common';
import { StorageProvider } from '../storage.interface';

@Injectable()
export class S3StorageProvider implements StorageProvider {
  async upload(_buffer: Buffer, _path: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.upload is not implemented yet');
  }

  async delete(_path: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.delete is not implemented yet');
  }

  async exists(_path: string): Promise<boolean> {
    throw new NotImplementedException('S3StorageProvider.exists is not implemented yet');
  }

  getUrl(_path: string): string {
    throw new NotImplementedException('S3StorageProvider.getUrl is not implemented yet');
  }

  async copy(_source: string, _destination: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.copy is not implemented yet');
  }

  async move(_source: string, _destination: string): Promise<void> {
    throw new NotImplementedException('S3StorageProvider.move is not implemented yet');
  }
}
