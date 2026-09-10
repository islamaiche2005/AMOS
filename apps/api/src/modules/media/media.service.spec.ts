import { Test, TestingModule } from '@nestjs/testing';
import { MediaService } from './media.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ImageProcessorService } from './pipelines/image-processor.service';
import { StorageDriver, MediaType } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';

describe('MediaService', () => {
  let service: MediaService;
  let prisma: PrismaService;
  let storage: StorageService;
  let processor: ImageProcessorService;

  const mockBuffer = Buffer.from('test-image-data');
  const tenantId = 't-1';
  const mockMediaId = 'm-1';

  const mockPipelineResult = {
    original: { buffer: Buffer.from('1'), metadata: { width: 1000, height: 1000, mimeType: 'image/webp', size: 100 }, variant: 'original' },
    large: { buffer: Buffer.from('2'), metadata: { width: 1000, height: 1000, mimeType: 'image/webp', size: 100 }, variant: 'large' },
    medium: { buffer: Buffer.from('3'), metadata: { width: 800, height: 800, mimeType: 'image/webp', size: 80 }, variant: 'medium' },
    small: { buffer: Buffer.from('4'), metadata: { width: 400, height: 400, mimeType: 'image/webp', size: 40 }, variant: 'small' },
    thumbnail: { buffer: Buffer.from('5'), metadata: { width: 200, height: 200, mimeType: 'image/webp', size: 20 }, variant: 'thumbnail' },
  };

  const mockMediaRecord = {
    id: mockMediaId,
    tenantId,
    filename: 'm-1.webp',
    originalName: 'test.jpg',
    mimeType: 'image/webp',
    size: 100,
    sha256: 'hash',
    path: `${tenantId}/${mockMediaId}/original.webp`,
    storageDriver: StorageDriver.LOCAL,
    type: MediaType.IMAGE,
    width: 1000,
    height: 1000,
    deletedAt: null,
    variants: [
      { variant: 'original', path: `${tenantId}/${mockMediaId}/original.webp` }
    ]
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        {
          provide: PrismaService,
          useValue: {
            media: {
              findFirst: jest.fn(),
              findMany: jest.fn(),
              count: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
            },
            product: {
              findFirst: jest.fn(),
            },
            mediaVariant: {
              deleteMany: jest.fn(),
            },
            $transaction: jest.fn((callback) => callback(prisma)),
          },
        },
        {
          provide: StorageService,
          useValue: {
            upload: jest.fn(),
            delete: jest.fn(),
            getUrl: jest.fn((path: string) => `https://media.example/${path}`),
            getDefaultDriver: jest.fn(() => StorageDriver.LOCAL),
          },
        },
        {
          provide: ImageProcessorService,
          useValue: {
            generateVariants: jest.fn().mockResolvedValue(mockPipelineResult),
          },
        },
      ],
    }).compile();

    service = module.get<MediaService>(MediaService);
    prisma = module.get<PrismaService>(PrismaService);
    storage = module.get<StorageService>(StorageService);
    processor = module.get<ImageProcessorService>(ImageProcessorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should return existing media if hash matches', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(mockMediaRecord);

      const result = await service.create({
        tenantId,
        buffer: mockBuffer,
        originalName: 'test.jpg',
        deduplicate: true,
      });

      expect(result).toEqual(mockMediaRecord);
      expect(processor.generateVariants).not.toHaveBeenCalled();
    });

    it('should process and create new media record', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.media.create as jest.Mock).mockResolvedValue(mockMediaRecord);

      const result = await service.create({
        tenantId,
        buffer: mockBuffer,
        originalName: 'test.jpg'
      });

      expect(processor.generateVariants).toHaveBeenCalledWith(mockBuffer, 'webp');
      expect(storage.upload).toHaveBeenCalledTimes(5);
      expect(prisma.media.create).toHaveBeenCalled();
      expect(result).toEqual(mockMediaRecord);
    });

    it('does not deduplicate product-scoped uploads across stores and never uses the filename as a storage key', async () => {
      (prisma.media.create as jest.Mock).mockResolvedValue(mockMediaRecord);

      await service.create({
        tenantId,
        buffer: mockBuffer,
        originalName: '../../unsafe.php',
        deduplicate: false,
      });

      expect(prisma.media.findFirst).not.toHaveBeenCalled();
      const uploadedPaths = (storage.upload as jest.Mock).mock.calls.map((call) => call[1] as string);
      expect(uploadedPaths).toHaveLength(5);
      expect(uploadedPaths.every((path) => path.startsWith(`${tenantId}/`) && path.endsWith('.webp'))).toBe(true);
      expect(uploadedPaths.some((path) => path.includes('unsafe.php') || path.includes('..'))).toBe(false);
      expect(prisma.media.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ originalName: '.._.._unsafe.php' }),
      }));
    });
  });

  describe('getByIdForStore', () => {
    it('returns media only through the requested store association', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(mockMediaRecord);
      const result = await service.getByIdForStore(tenantId, 'store-1', mockMediaId);
      expect(result).toEqual(expect.objectContaining({
        id: mockMediaId,
        originalName: 'test.jpg',
        url: `https://media.example/${tenantId}/${mockMediaId}/original.webp`,
      }));
      expect(result).not.toHaveProperty('tenantId');
      expect(result).not.toHaveProperty('path');
      expect(result).not.toHaveProperty('sha256');
      expect(prisma.media.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          id: mockMediaId,
          tenantId,
          products: { some: { product: { tenantId, storeId: 'store-1', deletedAt: null } } },
        }),
      }));
    });

    it('fails closed when the media is unavailable in the store', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getByIdForStore(tenantId, 'store-2', mockMediaId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should soft delete and remove physical files', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(mockMediaRecord);
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);
      
      await service.deleteUnreferencedForTenant(tenantId, mockMediaId);
      
      expect(prisma.media.update).toHaveBeenCalledWith({
        where: { id: mockMediaId },
        data: { deletedAt: expect.any(Date) }
      });
      expect(storage.delete).toHaveBeenCalledWith(`${tenantId}/${mockMediaId}/original.webp`, StorageDriver.LOCAL);
    });

    it('rejects deletion when the asset is outside tenant scope', async () => {
      (prisma.media.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteUnreferencedForTenant('tenant-2', mockMediaId)).rejects.toThrow(NotFoundException);
      expect(prisma.media.update).not.toHaveBeenCalled();
      expect(storage.delete).not.toHaveBeenCalled();
    });
  });

  describe('findAllForStore', () => {
    it('uses product association, tenant, and store in the read boundary', async () => {
      (prisma.media.count as jest.Mock).mockResolvedValue(0);
      (prisma.media.findMany as jest.Mock).mockResolvedValue([]);
      await service.findAllForStore({ tenantId, storeId: 'store-1', take: 500 });
      expect(prisma.media.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          tenantId,
          products: { some: { product: { tenantId, storeId: 'store-1', deletedAt: null } } },
        }),
        take: 100,
      }));
    });
  });

});
