import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import { LocalStorageProvider } from './providers/local.storage';
import { S3StorageProvider } from './providers/s3.storage';
import { R2StorageProvider } from './providers/r2.storage';
import { MinioStorageProvider } from './providers/minio.storage';
import { StorageDriver } from '@prisma/client';
import { NotImplementedException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('StorageService', () => {
  let service: StorageService;
  let testDir: string;

  beforeAll(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'amos-test-storage-'));
  });

  afterAll(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        LocalStorageProvider,
        S3StorageProvider,
        R2StorageProvider,
        MinioStorageProvider,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, defaultValue: any) => {
              if (key === 'STORAGE_LOCAL_PATH') return testDir;
              if (key === 'STORAGE_PUBLIC_URL') return 'http://localhost:3000/uploads';
              if (key === 'STORAGE_DRIVER') return 'LOCAL';
              return defaultValue;
            },
          },
        },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Local Provider', () => {
    it('should upload a file and verify it exists', async () => {
      const buffer = Buffer.from('test data');
      const testPath = 'tenant-1/media-1/original.txt';

      await service.upload(buffer, testPath, StorageDriver.LOCAL);
      
      const exists = await service.exists(testPath, StorageDriver.LOCAL);
      expect(exists).toBe(true);

      const fileContent = await fs.readFile(path.join(testDir, testPath), 'utf8');
      expect(fileContent).toBe('test data');
    });

    it('should generate correct URL', () => {
      const url = service.getUrl('tenant-1/media-1/original.txt', StorageDriver.LOCAL);
      expect(url).toBe('http://localhost:3000/uploads/tenant-1/media-1/original.txt');
    });

    it('should delete a file', async () => {
      const buffer = Buffer.from('test data');
      const testPath = 'tenant-1/media-2/delete.txt';
      await service.upload(buffer, testPath, StorageDriver.LOCAL);
      await service.delete(testPath, StorageDriver.LOCAL);
      const exists = await service.exists(testPath, StorageDriver.LOCAL);
      expect(exists).toBe(false);
    });

    it('rejects traversal paths instead of resolving outside the storage root', async () => {
      await expect(service.upload(Buffer.from('unsafe'), '../outside.txt', StorageDriver.LOCAL))
        .rejects.toThrow('Failed to upload file to local storage');
      expect(() => service.getUrl('../outside.txt', StorageDriver.LOCAL)).toThrow('Invalid storage path');
    });
  });

  describe('Unsupported Providers', () => {
    it('should throw NotImplementedException for S3', async () => {
      await expect(service.upload(Buffer.from('data'), 'test.txt', StorageDriver.S3))
        .rejects
        .toThrow(NotImplementedException);
    });

    it('should throw NotImplementedException for R2', async () => {
      expect(() => service.getUrl('test.txt', StorageDriver.R2))
        .toThrow(NotImplementedException);
    });

    it('should throw NotImplementedException for MinIO', async () => {
      await expect(service.delete('test.txt', StorageDriver.MINIO))
        .rejects
        .toThrow(NotImplementedException);
    });
  });
});
