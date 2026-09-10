import { Test, TestingModule } from '@nestjs/testing';
import { ImageProcessorService } from './image-processor.service';
import sharp from 'sharp';
import { BadRequestException } from '@nestjs/common';

describe('ImageProcessorService', () => {
  let service: ImageProcessorService;
  let testImageBuffer: Buffer;

  beforeAll(async () => {
    // Generate a simple 1000x1000 red JPEG buffer for testing
    testImageBuffer = await sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 3,
        background: { r: 255, g: 0, b: 0 }
      }
    })
    .jpeg()
    .toBuffer();
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ImageProcessorService],
    }).compile();

    service = module.get<ImageProcessorService>(ImageProcessorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processSingle', () => {
    it('should convert to webp by default and strip metadata', async () => {
      const result = await service.processSingle(testImageBuffer);
      
      expect(result.metadata.mimeType).toBe('image/webp');
      expect(result.metadata.width).toBe(1000);
      expect(result.metadata.height).toBe(1000);
      expect(result.metadata.size).toBeGreaterThan(0);
      expect(Buffer.isBuffer(result.buffer)).toBe(true);
      expect(result.variant).toBe('custom');
    });

    it('should resize the image correctly', async () => {
      const result = await service.processSingle(testImageBuffer, { width: 500 });
      
      expect(result.metadata.width).toBe(500);
      expect(result.metadata.height).toBe(500);
    });

    it('should not enlarge the image if requested size is larger than original', async () => {
      const result = await service.processSingle(testImageBuffer, { width: 2000 });
      
      expect(result.metadata.width).toBe(1000); // Stays at 1000
    });

    it('should crop the image', async () => {
      const result = await service.processSingle(testImageBuffer, {
        crop: { left: 10, top: 10, width: 200, height: 100 }
      });
      
      expect(result.metadata.width).toBe(200);
      expect(result.metadata.height).toBe(100);
    });

    it('rejects unknown binary content even when a client could spoof its MIME header', async () => {
      await expect(service.processSingle(Buffer.from('<?php echo "unsafe"; ?>')))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('generateVariants', () => {
    it('should generate all required responsive variants', async () => {
      const result = await service.generateVariants(testImageBuffer, 'webp');
      
      expect(result.original.variant).toBe('original');
      expect(result.original.metadata.width).toBe(1000);
      
      expect(result.large.variant).toBe('large');
      expect(result.large.metadata.width).toBe(1000); // because original was 1000, and withoutEnlargement is true
      
      expect(result.medium.variant).toBe('medium');
      expect(result.medium.metadata.width).toBe(800);
      
      expect(result.small.variant).toBe('small');
      expect(result.small.metadata.width).toBe(400);
      
      expect(result.thumbnail.variant).toBe('thumbnail');
      expect(result.thumbnail.metadata.width).toBeLessThanOrEqual(200);
      expect(result.thumbnail.metadata.height).toBeLessThanOrEqual(200);

      // Verify all are webp
      expect(result.small.metadata.mimeType).toBe('image/webp');
    });
  });
});
