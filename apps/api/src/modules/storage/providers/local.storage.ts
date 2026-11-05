import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageProvider } from '../storage.interface';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly storagePath: string;
  private readonly publicUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.storagePath = path.resolve(this.configService.get<string>('STORAGE_LOCAL_PATH', './uploads'));
    this.publicUrl = this.configService.get<string>('STORAGE_PUBLIC_URL', 'http://localhost:4000/uploads');
  }

  private normalizeRelativePath(relativePath: string): string {
    const normalized = relativePath.replace(/\\/g, '/');
    if (!normalized || normalized.startsWith('/') || normalized.split('/').some((part) => part === '..' || part === '.')) {
      throw new InternalServerErrorException('Invalid storage path');
    }
    return normalized;
  }

  private getAbsolutePath(relativePath: string): string {
    const fullPath = path.resolve(this.storagePath, this.normalizeRelativePath(relativePath));
    if (!fullPath.startsWith(`${this.storagePath}${path.sep}`)) {
      throw new InternalServerErrorException('Invalid storage path');
    }
    return fullPath;
  }

  async upload(buffer: Buffer, relativePath: string): Promise<void> {
    try {
      const fullPath = this.getAbsolutePath(relativePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, buffer);
    } catch (_error) {
      throw new InternalServerErrorException('Failed to upload file to local storage');
    }
  }

  async delete(relativePath: string): Promise<void> {
    try {
      const fullPath = this.getAbsolutePath(relativePath);
      const fileExists = await this.exists(relativePath);
      if (fileExists) {
        await fs.unlink(fullPath);
      }
    } catch (_error) {
      throw new InternalServerErrorException('Failed to delete file from local storage');
    }
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      const fullPath = this.getAbsolutePath(relativePath);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  getUrl(relativePath: string): string {
    const cleanPath = this.normalizeRelativePath(relativePath);
    const cleanBase = this.publicUrl.endsWith('/') ? this.publicUrl.substring(0, this.publicUrl.length - 1) : this.publicUrl;
    return `${cleanBase}/${cleanPath}`;
  }

  async copy(source: string, destination: string): Promise<void> {
    try {
      const sourcePath = this.getAbsolutePath(source);
      const destPath = this.getAbsolutePath(destination);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.copyFile(sourcePath, destPath);
    } catch (_error) {
      throw new InternalServerErrorException('Failed to copy file in local storage');
    }
  }

  async move(source: string, destination: string): Promise<void> {
    try {
      const sourcePath = this.getAbsolutePath(source);
      const destPath = this.getAbsolutePath(destination);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.rename(sourcePath, destPath);
    } catch (_error) {
      throw new InternalServerErrorException('Failed to move file in local storage');
    }
  }
}
