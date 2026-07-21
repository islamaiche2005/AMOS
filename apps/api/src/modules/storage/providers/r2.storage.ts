import { Injectable, NotImplementedException } from '@nestjs/common';
import { StorageProvider } from '../storage.interface';

@Injectable()
export class R2StorageProvider implements StorageProvider {
  async upload(buffer: Buffer, path: string): Promise<void> {
    throw new NotImplementedException('R2StorageProvider.upload is not implemented yet');
  }

  async delete(path: string): Promise<void> {
    throw new NotImplementedException('R2StorageProvider.delete is not implemented yet');
  }

  async exists(path: string): Promise<boolean> {
    throw new NotImplementedException('R2StorageProvider.exists is not implemented yet');
  }

  getUrl(path: string): string {
    throw new NotImplementedException('R2StorageProvider.getUrl is not implemented yet');
  }

  async copy(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('R2StorageProvider.copy is not implemented yet');
  }

  async move(source: string, destination: string): Promise<void> {
    throw new NotImplementedException('R2StorageProvider.move is not implemented yet');
  }
}
