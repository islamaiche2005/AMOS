import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ImageProcessorService, PipelineResult } from './pipelines/image-processor.service';
import { StorageDriver, MediaType, Media, MediaVariant } from '@prisma/client';
import { randomUUID, createHash } from 'crypto';
import * as path from 'path';

export interface CreateMediaParams {
  tenantId: string;
  buffer: Buffer;
  originalName: string;
  folderId?: string;
  altText?: string;
}

export interface ReplaceMediaParams {
  mediaId: string;
  buffer: Buffer;
  originalName: string;
}

export interface FindAllMediaParams {
  tenantId: string;
  skip?: number;
  take?: number;
  search?: string;
  mimeType?: string;
  startDate?: Date;
  endDate?: Date;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  skip: number;
  take: number;
}

export type MediaWithVariants = Media & { variants: MediaVariant[] };

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly imageProcessor: ImageProcessorService,
  ) {}

  private calculateHash(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  private generateStoragePath(tenantId: string, mediaId: string, variantName: string, format: string): string {
    return `${tenantId}/${mediaId}/${variantName}.${format}`;
  }

  async create(params: CreateMediaParams): Promise<MediaWithVariants> {
    const { tenantId, buffer, originalName, folderId, altText } = params;
    
    // Check hash for deduplication within tenant
    const sha256 = this.calculateHash(buffer);
    const existing = await this.prisma.media.findFirst({
      where: { tenantId, sha256, deletedAt: null },
      include: { variants: true }
    });

    if (existing) {
      return existing;
    }

    const mediaId = randomUUID();
    const processed = await this.imageProcessor.generateVariants(buffer, 'webp');
    const storageDriver = StorageDriver.LOCAL; // Will be driven by config/StorageService internally

    const uploadedPaths: string[] = [];

    try {
      // Store all variants
      const variantsData: any[] = [];
      const extension = 'webp';

      for (const [key, result] of Object.entries(processed)) {
        const variantPath = this.generateStoragePath(tenantId, mediaId, key, extension);
        await this.storageService.upload(result.buffer, variantPath);
        uploadedPaths.push(variantPath);
        
        variantsData.push({
          variant: key,
          path: variantPath,
          mimeType: result.metadata.mimeType,
          width: result.metadata.width,
          height: result.metadata.height,
          size: result.metadata.size,
        });
      }

      // Create Database Records
      const originalResult = processed.original;
      const media = await this.prisma.media.create({
        data: {
          id: mediaId,
          tenantId,
          folderId,
          filename: `${mediaId}.${extension}`,
          originalName,
          mimeType: originalResult.metadata.mimeType,
          size: originalResult.metadata.size,
          sha256,
          path: this.generateStoragePath(tenantId, mediaId, 'original', extension),
          storageDriver,
          type: MediaType.IMAGE,
          altText,
          width: originalResult.metadata.width,
          height: originalResult.metadata.height,
          variants: {
            create: variantsData,
          },
        },
        include: {
          variants: true,
        }
      });

      return media;
    } catch (error) {
      // Compensation rollback: delete any files that were uploaded before the error
      for (const uploadedPath of uploadedPaths) {
        await this.storageService.delete(uploadedPath, storageDriver).catch(() => {});
      }
      
      const message = error instanceof Error ? error.message : String(error);
      throw new InternalServerErrorException(`Failed to create media: ${message}`);
    }
  }

  async getById(mediaId: string): Promise<MediaWithVariants> {
    const media = await this.prisma.media.findUnique({
      where: { id: mediaId },
      include: { variants: true },
    });

    if (!media || media.deletedAt) {
      throw new NotFoundException(`Media with ID ${mediaId} not found`);
    }

    return media;
  }

  async findAll(params: FindAllMediaParams): Promise<PaginatedResult<MediaWithVariants>> {
    const { tenantId, skip = 0, take = 10, search, mimeType, startDate, endDate, sortBy = 'createdAt', sortOrder = 'desc' } = params;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (search) {
      where.originalName = { contains: search, mode: 'insensitive' };
    }

    if (mimeType) {
      where.mimeType = mimeType;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    const [total, data] = await Promise.all([
      this.prisma.media.count({ where }),
      this.prisma.media.findMany({
        where,
        skip,
        take,
        orderBy: {
          [sortBy]: sortOrder,
        },
        include: {
          variants: true,
        },
      }),
    ]);

    return {
      data,
      total,
      skip,
      take,
    };
  }

  async delete(mediaId: string): Promise<void> {
    const media = await this.getById(mediaId);

    // Reject deletion if media is referenced by a Product
    const isReferenced = await this.prisma.product.findFirst({
      where: {
        OR: [
          { featuredMediaId: mediaId },
          { productMedia: { some: { mediaId } } }
        ]
      }
    });

    if (isReferenced) {
      throw new BadRequestException('Cannot delete media because it is referenced by a product');
    }

    // Wrap DB deletion in transaction to ensure safety
    await this.prisma.$transaction(async (tx) => {
      // Soft delete in database
      await tx.media.update({
        where: { id: mediaId },
        data: { deletedAt: new Date() },
      });
    });

    // Remove all physical files
    for (const variant of media.variants) {
      try {
        await this.storageService.delete(variant.path, media.storageDriver);
      } catch (error) {
        // Log error but don't fail the deletion process
        console.error(`Failed to delete file ${variant.path}`, error);
      }
    }
  }

  async replace(params: ReplaceMediaParams): Promise<MediaWithVariants> {
    const { mediaId, buffer, originalName } = params;
    const existingMedia = await this.getById(mediaId);

    const processed = await this.imageProcessor.generateVariants(buffer, 'webp');
    const sha256 = this.calculateHash(buffer);
    const tenantId = existingMedia.tenantId;

    // We can run db operations in a transaction
    const uploadedPaths: string[] = [];
    
    try {
      const variantsData: any[] = [];
      const extension = 'webp';

      // 1. Upload new files (overwriting or replacing paths)
      for (const [key, result] of Object.entries(processed)) {
        const variantPath = this.generateStoragePath(tenantId, mediaId, key, extension);
        await this.storageService.upload(result.buffer, variantPath, existingMedia.storageDriver);
        uploadedPaths.push(variantPath);
        
        variantsData.push({
          variant: key,
          path: variantPath,
          mimeType: result.metadata.mimeType,
          width: result.metadata.width,
          height: result.metadata.height,
          size: result.metadata.size,
        });
      }

      // 2. Extract old variant paths for cleanup later
      const oldVariantPaths = existingMedia.variants.map(v => v.path);

      // 3. Delete old DB variants and create new ones, update media
      const originalResult = processed.original;
      
      const updatedMedia = await this.prisma.$transaction(async (tx) => {
        await tx.mediaVariant.deleteMany({
          where: { mediaId }
        });

        return tx.media.update({
          where: { id: mediaId },
          data: {
            filename: `${mediaId}.${extension}`,
            originalName,
            mimeType: originalResult.metadata.mimeType,
            size: originalResult.metadata.size,
            sha256,
            path: this.generateStoragePath(tenantId, mediaId, 'original', extension),
            width: originalResult.metadata.width,
            height: originalResult.metadata.height,
            variants: {
              create: variantsData,
            }
          },
          include: { variants: true }
        });
      });

      // 4. DB transaction succeeded. Delete old files safely (only if path changed, or just overwrite is safe)
      // Since path depends on tenant/mediaId/variant, if it overwrote, it's fine. If paths changed, we delete old.
      for (const oldPath of oldVariantPaths) {
        if (!uploadedPaths.includes(oldPath)) {
          await this.storageService.delete(oldPath, existingMedia.storageDriver).catch(() => {});
        }
      }

      return updatedMedia;
    } catch (error) {
      // Compensation rollback for replace: delete any newly uploaded files
      for (const uploadedPath of uploadedPaths) {
        await this.storageService.delete(uploadedPath, existingMedia.storageDriver).catch(() => {});
      }
      
      const message = error instanceof Error ? error.message : String(error);
      throw new InternalServerErrorException(`Failed to replace media: ${message}`);
    }
  }
}
