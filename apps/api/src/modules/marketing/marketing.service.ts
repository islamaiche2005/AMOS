import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreatePixelDto,
  GetMarketingAnalyticsDto,
  UpdatePixelDto,
} from './dto/marketing.dto';
import { MarketingPixel, Prisma } from '@prisma/client';
import {
  containsSensitiveKey,
  sanitizeSensitiveData,
} from '../../common/security/sensitive-data-sanitizer';

@Injectable()
export class MarketingService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // PIXELS CRUD
  // ============================================

  async getPixels(tenantId: string, storeId: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const pixels = await this.prisma.marketingPixel.findMany({
      where: { tenantId, storeId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return pixels.map((pixel) => this.publicPixel(pixel));
  }

  async getPixelById(tenantId: string, storeId: string, id: string) {
    return this.publicPixel(await this.scopedPixel(this.prisma, tenantId, storeId, id));
  }

  async createPixel(tenantId: string, storeId: string, dto: CreatePixelDto) {
    this.assertPublicSettings(dto.settings);
    const pixel = await this.prisma.$transaction(async (tx) => {
      await this.assertStore(tx, tenantId, storeId);
      return tx.marketingPixel.create({
        data: {
          tenantId,
          storeId,
          provider: dto.provider,
          pixelId: dto.pixelId,
          name: dto.name,
          isActive: dto.isActive ?? true,
          settings: dto.settings
            ? dto.settings as Prisma.InputJsonValue
            : Prisma.JsonNull,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.publicPixel(pixel);
  }

  async updatePixel(tenantId: string, storeId: string, id: string, dto: UpdatePixelDto) {
    this.assertPublicSettings(dto.settings);
    const pixel = await this.prisma.$transaction(async (tx) => {
      await this.scopedPixel(tx, tenantId, storeId, id);
      return tx.marketingPixel.update({
        where: { id },
        data: {
          provider: dto.provider,
          pixelId: dto.pixelId,
          name: dto.name,
          isActive: dto.isActive,
          settings: dto.settings === undefined
            ? undefined
            : dto.settings as Prisma.InputJsonValue,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.publicPixel(pixel);
  }

  async deletePixel(tenantId: string, storeId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.scopedPixel(tx, tenantId, storeId, id);
      await tx.marketingPixel.delete({ where: { id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { success: true };
  }

  // ============================================
  // ANALYTICS & KPIs
  // ============================================

  async getAnalytics(tenantId: string, storeId: string, _dto: GetMarketingAnalyticsDto) {
    await this.assertStore(this.prisma, tenantId, storeId);
    // MarketingSpend has no Store relation in the approved schema. Returning its
    // tenant-wide totals on a Store route would disclose and mix inaccessible data.
    throw new ServiceUnavailableException(
      'Store-scoped marketing analytics are unavailable until spend has authoritative Store attribution',
    );
  }

  private async assertStore(
    client: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
  ) {
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found');
  }

  private async scopedPixel(
    client: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
    id: string,
  ): Promise<MarketingPixel> {
    const pixel = await client.marketingPixel.findFirst({
      where: { id, tenantId, storeId },
    });
    if (!pixel) throw new NotFoundException('Pixel not found in store scope');
    return pixel;
  }

  private publicPixel(pixel: MarketingPixel) {
    return {
      id: pixel.id,
      storeId: pixel.storeId,
      provider: pixel.provider,
      pixelId: pixel.pixelId,
      name: pixel.name,
      isActive: pixel.isActive,
      settings: sanitizeSensitiveData(pixel.settings),
      createdAt: pixel.createdAt,
      updatedAt: pixel.updatedAt,
    };
  }

  private assertPublicSettings(settings?: Record<string, unknown>) {
    if (settings && containsSensitiveKey(settings)) {
      throw new BadRequestException('Secrets are not accepted in pixel settings');
    }
  }
}
