import { Injectable, Inject, ConflictException, BadRequestException } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service';
import { CheckoutRequestDto } from './dto/checkout-request.dto';
import { REDIS_CLIENT } from '../../common/redis/redis.module';
import Redis from 'ioredis';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { ShippingPricingDeliveryMode } from '@prisma/client';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly ordersService: OrdersService,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
    private readonly prisma: PrismaService,
    private readonly algeriaCommercePack: AlgeriaCommercePackService,
  ) {}

  private generateRequestFingerprint(dto: CheckoutRequestDto): string {
    const payload = JSON.stringify(dto);
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  async processCheckout(tenantId: string, userId: string, idempotencyKey: string, dto: CheckoutRequestDto) {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const redisKey = `checkout_idempotency:${tenantId}:${dto.storeId}:${idempotencyKey}`;
    const fingerprint = this.generateRequestFingerprint(dto);

    // 1. Check Idempotency cache
    const cachedEntryStr = await this.redisClient.get(redisKey);
    if (cachedEntryStr) {
      const cachedEntry = JSON.parse(cachedEntryStr);
      
      // If the fingerprint matches, return the cached successful response
      if (cachedEntry.fingerprint === fingerprint) {
        return cachedEntry.response;
      }
      
      // If the fingerprint doesn't match, it's a conflict
      throw new ConflictException('Idempotency key already used with a different payload');
    }

    const store = await this.prisma.store.findFirst({
      where: {
        id: dto.storeId,
        tenantId,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!store) {
      throw new BadRequestException('Target store is unavailable');
    }

    const wilaya = this.algeriaCommercePack.resolveWilaya(dto.wilaya);
    const persistedWilaya = await this.prisma.wilaya.findUnique({
      where: { code: wilaya.code },
      select: { id: true },
    });
    if (!persistedWilaya) {
      throw new BadRequestException('Selected Wilaya is not configured');
    }

    for (const item of dto.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException('Quantity must be a positive integer');
      }
      const availableVariant = await this.prisma.productVariant.findFirst({
        where: {
          id: item.productVariantId,
          productId: item.productId,
          tenantId,
          isActive: true,
          product: {
            tenantId,
            storeId: store.id,
            visibility: 'PUBLIC',
            deletedAt: null,
          },
        },
        select: { id: true },
      });
      if (!availableVariant) {
        throw new BadRequestException('A checkout item is unavailable');
      }
    }

    const primaryPhone = this.algeriaCommercePack.normalizePhone(dto.phone);
    const secondaryPhone = dto.secondaryPhone
      ? this.algeriaCommercePack.normalizePhone(dto.secondaryPhone)
      : undefined;
    const deliveryMode = this.algeriaCommercePack.resolveDeliveryMode(dto.deliveryMode);
    const deliveryInstructions = [
      dto.landmark?.trim() ? `Landmark: ${dto.landmark.trim()}` : undefined,
      dto.deliveryNotes?.trim(),
    ].filter((value): value is string => Boolean(value)).join('\n') || undefined;

    const canonicalOrderInput = {
      storeId: store.id,
      customerName: dto.fullName.trim(),
      customerPhone: primaryPhone.e164,
      customerPhone2: secondaryPhone?.e164,
      customerEmail: dto.email?.trim().toLowerCase(),
      wilayaId: persistedWilaya.id,
      // No authoritative commune dataset exists yet. Preserve a typed,
      // trimmed value without claiming Wilaya-to-commune validation.
      communeId: dto.commune.trim(),
      address: dto.addressLine.trim(),
      deliveryInstructions,
      deliveryType: this.algeriaCommercePack.toLegacyDeliveryType(deliveryMode),
      notes: dto.customerNote?.trim(),
      items: dto.items.map((item) => ({
        productId: item.productId,
        productVariantId: item.productVariantId,
        quantity: item.quantity,
      })),
    };

    // Delegate canonical pricing, inventory checks, persistence, audit and
    // events to OrdersService. Checkout never forwards client prices/states.
    try {
      const order = await this.ordersService.create(tenantId, userId, canonicalOrderInput, {
        currency: this.algeriaCommercePack.getCurrencyDefault(),
        shippingPricing: {
          commune: dto.commune.trim(),
          deliveryMode: deliveryMode as ShippingPricingDeliveryMode,
          storeShippingProviderId: dto.storeShippingProviderId,
        },
      });
      
      // 3. Cache the successful result for 24 hours
      const cachePayload = {
        fingerprint,
        response: order,
      };
      
      await this.redisClient.set(redisKey, JSON.stringify(cachePayload), 'EX', 86400); // 24 hours

      return order;
    } catch (error) {
      // If creation fails (e.g., validation, inventory), we do NOT cache the failure.
      // This allows the user to retry with the same idempotency key once they fix the payload (e.g. adding a valid card or fixing stock).
      throw error;
    }
  }
}
