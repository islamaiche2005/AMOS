import { Injectable, BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export interface ProcessImageOptions {
  width?: number;
  height?: number;
  crop?: { left: number; top: number; width: number; height: number };
  rotate?: number;
  format?: 'webp' | 'jpeg' | 'png';
  quality?: number;
  stripMetadata?: boolean;
}

export interface ImageProcessingResult {
  buffer: Buffer;
  metadata: {
    width: number;
    height: number;
    mimeType: string;
    size: number;
  };
  variant: string;
}

export interface PipelineResult {
  original: ImageProcessingResult;
  thumbnail: ImageProcessingResult;
  small: ImageProcessingResult;
  medium: ImageProcessingResult;
  large: ImageProcessingResult;
}

@Injectable()
export class ImageProcessorService {
  private static readonly MAX_INPUT_PIXELS = 40_000_000;
  private static readonly MAX_DIMENSION = 12_000;
  private static readonly ALLOWED_INPUT_FORMATS = new Set(['jpeg', 'png', 'webp']);

  private getMimeType(format: string): string {
    switch (format) {
      case 'webp': return 'image/webp';
      case 'jpeg':
      case 'jpg': return 'image/jpeg';
      case 'png': return 'image/png';
      default: return `image/${format}`;
    }
  }

  async processSingle(buffer: Buffer, options: ProcessImageOptions = {}): Promise<ImageProcessingResult> {
    try {
      const inputMetadata = await sharp(buffer, {
        limitInputPixels: ImageProcessorService.MAX_INPUT_PIXELS,
        sequentialRead: true,
      }).metadata();
      if (!inputMetadata.format || !ImageProcessorService.ALLOWED_INPUT_FORMATS.has(inputMetadata.format)) {
        throw new BadRequestException('Image content must be JPEG, PNG, or WebP');
      }
      if (!inputMetadata.width || !inputMetadata.height
        || inputMetadata.width > ImageProcessorService.MAX_DIMENSION
        || inputMetadata.height > ImageProcessorService.MAX_DIMENSION
        || inputMetadata.width * inputMetadata.height > ImageProcessorService.MAX_INPUT_PIXELS) {
        throw new BadRequestException('Image dimensions exceed the safe processing limit');
      }
      if ((inputMetadata.pages ?? 1) > 1) {
        throw new BadRequestException('Animated images are not supported');
      }

      let pipeline = sharp(buffer, {
        limitInputPixels: ImageProcessorService.MAX_INPUT_PIXELS,
        sequentialRead: true,
      });

      if (options.stripMetadata === false) {
        // Keep EXIF data if explicitly requested
        pipeline = pipeline.withMetadata();
      }

      if (options.rotate) {
        pipeline = pipeline.rotate(options.rotate);
      } else {
        pipeline = pipeline.rotate(); // Auto-orient based on EXIF before stripping
      }

      if (options.crop) {
        pipeline = pipeline.extract(options.crop);
      }

      if (options.width || options.height) {
        pipeline = pipeline.resize({
          width: options.width,
          height: options.height,
          fit: 'inside',
          withoutEnlargement: true,
        });
      }

      const format = options.format || 'webp';
      if (format === 'webp') {
        pipeline = pipeline.webp({ quality: options.quality || 80 });
      } else if (format === 'jpeg') {
        pipeline = pipeline.jpeg({ quality: options.quality || 80, progressive: true });
      } else if (format === 'png') {
        pipeline = pipeline.png({ quality: options.quality || 80, compressionLevel: 9 });
      }

      const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

      return {
        buffer: data,
        metadata: {
          width: info.width,
          height: info.height,
          mimeType: this.getMimeType(info.format),
          size: info.size,
        },
        variant: 'custom',
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      const message = error instanceof Error ? error.message : String(error);
      const safeReason = /pixel limit|Input image exceeds pixel limit/i.test(message)
        ? 'Image dimensions exceed the safe processing limit'
        : 'Image content is invalid or unsupported';
      throw new BadRequestException(safeReason);
    }
  }

  async generateVariants(buffer: Buffer, format: 'webp' | 'jpeg' | 'png' = 'webp'): Promise<PipelineResult> {
    const original = await this.processSingle(buffer, { format });
    
    const [large, medium, small, thumbnail] = await Promise.all([
      this.processSingle(original.buffer, { width: 1200, format }),
      this.processSingle(original.buffer, { width: 800, format }),
      this.processSingle(original.buffer, { width: 400, format }),
      this.processSingle(original.buffer, { width: 200, height: 200, crop: undefined, format }), // Thumbnail fits inside 200x200
    ]);

    original.variant = 'original';
    large.variant = 'large';
    medium.variant = 'medium';
    small.variant = 'small';
    thumbnail.variant = 'thumbnail';

    return {
      original,
      large,
      medium,
      small,
      thumbnail,
    };
  }
}
