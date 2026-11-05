import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ImageProcessorService } from './pipelines/image-processor.service';
import { MediaType, Media, MediaVariant } from '@prisma/client';
import { randomUUID, createHash } from 'crypto';

export interface CreateMediaParams {
  tenantId: string;
  buffer: Buffer;
  originalName: string;
  folderId?: string;
  altText?: string;
  deduplicate?: boolean;
}

export interface FindAllMediaParams {
  tenantId: string;
  storeId: string;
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
export type StoreMediaView = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  altText: string | null;
  width: number | null;
  height: number | null;
  url: string;
  variants: Array<{
    variant: string;
    url: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    size: number;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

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

  private sanitizeOriginalName(value: string): string {
    const normalized = value.replace(/[\u0000-\u001f\u007f\\/]/g, '_').trim().slice(0, 255);
    return normalized || 'image';
  }

  private generateStoragePath(tenantId: string, mediaId: string, variantName: string, format: string): string {
    return `${tenantId}/${mediaId}/${variantName}.${format}`;
  }

  async create(params: CreateMediaParams): Promise<MediaWithVariants> {
    const { tenantId, buffer, originalName, folderId, altText, deduplicate = false } = params;
    const safeOriginalName = this.sanitizeOriginalName(originalName);
    
    // Check hash for deduplication within tenant
    const sha256 = this.calculateHash(buffer);
    if (deduplicate) {
      const existing = await this.prisma.media.findFirst({
        where: { tenantId, sha256, deletedAt: null },
        include: { variants: true }
      });

      if (existing) {
        return existing;
      }
    }

    const mediaId = randomUUID();
    const processed = await this.imageProcessor.generateVariants(buffer, 'webp');
    const storageDriver = this.storageService.getDefaultDriver();

    const uploadedPaths: string[] = [];

    try {
      // Store all variants
      const variantsData: any[] = [];
      const extension = 'webp';

      for (const [key, result] of Object.entries(processed)) {
        const variantPath = this.generateStoragePath(tenantId, mediaId, key, extension);
        await this.storageService.upload(result.buffer, variantPath, storageDriver);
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
          originalName: safeOriginalName,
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
      
      throw new InternalServerErrorException('Failed to store image safely');
    }
  }

  private async getByIdForTenant(tenantId: string, mediaId: string): Promise<MediaWithVariants> {
    const media = await this.prisma.media.findFirst({
      where: { id: mediaId, tenantId, deletedAt: null },
      include: { variants: true },
    });

    if (!media) {
      throw new NotFoundException('Media not found');
    }

    return media;
  }

  private storeMediaView(media: MediaWithVariants): StoreMediaView {
    return {
      id: media.id,
      originalName: media.originalName,
      mimeType: media.mimeType,
      size: media.size,
      altText: media.altText,
      width: media.width,
      height: media.height,
      url: this.storageService.getUrl(media.path, media.storageDriver),
      variants: media.variants.map((variant) => ({
        variant: variant.variant,
        url: this.storageService.getUrl(variant.path, media.storageDriver),
        mimeType: variant.mimeType,
        width: variant.width,
        height: variant.height,
        size: variant.size,
      })),
      createdAt: media.createdAt,
      updatedAt: media.updatedAt,
    };
  }

  async getByIdForStore(tenantId: string, storeId: string, mediaId: string): Promise<StoreMediaView> {
    const media = await this.prisma.media.findFirst({
      where: {
        id: mediaId,
        tenantId,
        deletedAt: null,
        products: { some: { product: { tenantId, storeId, deletedAt: null } } },
      },
      include: { variants: true },
    });
    if (!media) throw new NotFoundException('Media not found in store scope');
    return this.storeMediaView(media);
  }

  async findAllForStore(params: FindAllMediaParams): Promise<PaginatedResult<StoreMediaView>> {
    const {
      tenantId,
      storeId,
      skip = 0,
      take = 10,
      search,
      mimeType,
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = params;
    const boundedTake = Math.min(take, 100);
    const safeSortBy = ['createdAt', 'updatedAt', 'originalName', 'size'].includes(sortBy)
      ? sortBy
      : 'createdAt';

    const where: any = {
      tenantId,
      deletedAt: null,
      products: { some: { product: { tenantId, storeId, deletedAt: null } } },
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
        take: boundedTake,
        orderBy: {
          [safeSortBy]: sortOrder,
        },
        include: {
          variants: true,
        },
      }),
    ]);

    return {
      data: data.map((media) => this.storeMediaView(media)),
      total,
      skip,
      take: boundedTake,
    };
  }

  async deleteUnreferencedForTenant(tenantId: string, mediaId: string): Promise<void> {
    const media = await this.getByIdForTenant(tenantId, mediaId);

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

}
