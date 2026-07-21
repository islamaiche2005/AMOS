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
              findUnique: jest.fn(),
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
        originalName: 'test.jpg'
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
  });

  describe('getById', () => {
    it('should return media if exists', async () => {
      (prisma.media.findUnique as jest.Mock).mockResolvedValue(mockMediaRecord);
      const result = await service.getById(mockMediaId);
      expect(result).toEqual(mockMediaRecord);
    });

    it('should throw NotFoundException if media is deleted', async () => {
      (prisma.media.findUnique as jest.Mock).mockResolvedValue({ ...mockMediaRecord, deletedAt: new Date() });
      await expect(service.getById(mockMediaId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should soft delete and remove physical files', async () => {
      (prisma.media.findUnique as jest.Mock).mockResolvedValue(mockMediaRecord);
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);
      
      await service.delete(mockMediaId);
      
      expect(prisma.media.update).toHaveBeenCalledWith({
        where: { id: mockMediaId },
        data: { deletedAt: expect.any(Date) }
      });
      expect(storage.delete).toHaveBeenCalledWith(`${tenantId}/${mockMediaId}/original.webp`, StorageDriver.LOCAL);
    });
  });

  describe('replace', () => {
    it('should replace variants and update record', async () => {
      (prisma.media.findUnique as jest.Mock).mockResolvedValue(mockMediaRecord);
      (prisma.media.update as jest.Mock).mockResolvedValue({ ...mockMediaRecord, originalName: 'new.jpg' });

      const result = await service.replace({
        mediaId: mockMediaId,
        buffer: Buffer.from('new-image'),
        originalName: 'new.jpg'
      });

      expect(processor.generateVariants).toHaveBeenCalled();
      expect(storage.upload).toHaveBeenCalledTimes(5);
      expect(prisma.mediaVariant.deleteMany).toHaveBeenCalledWith({ where: { mediaId: mockMediaId } });
      expect(prisma.media.update).toHaveBeenCalled();
      expect(result.originalName).toBe('new.jpg');
    });
  });
});
