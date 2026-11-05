import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service';
import { CheckoutRequestDto } from './dto/checkout-request.dto';
import { REDIS_CLIENT } from '../../common/redis/redis.module';
import Redis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { ShippingPricingDeliveryMode } from '@prisma/client';
import {
  buildCheckoutRequestHash,
  hashIdempotencyKey,
} from '../orders/order-commercial-integrity';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly ordersService: OrdersService,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
    private readonly prisma: PrismaService,
    private readonly algeriaCommercePack: AlgeriaCommercePackService,
  ) {}

  async processCheckout(tenantId: string, userId: string | undefined, idempotencyKey: string, dto: CheckoutRequestDto) {
    const keyHash = hashIdempotencyKey(idempotencyKey);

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
      couponCode: dto.couponCode?.trim().toUpperCase(),
      items: dto.items.map((item) => ({
        productId: item.productId,
        productVariantId: item.productVariantId,
        quantity: item.quantity,
      })),
    };

    const orderContext = {
      currency: this.algeriaCommercePack.getCurrencyDefault(),
      shippingPricing: {
        commune: dto.commune.trim(),
        deliveryMode: deliveryMode as ShippingPricingDeliveryMode,
        storeShippingProviderId: dto.storeShippingProviderId,
      },
    };
    const requestHash = buildCheckoutRequestHash({
      tenantId,
      storeId: store.id,
      actorId: userId ?? 'ANONYMOUS_STOREFRONT',
      order: canonicalOrderInput,
      context: orderContext,
    });
    const redisKey = `checkout_idempotency:${tenantId}:${store.id}:${keyHash}`;
    let cachedOrderId: string | undefined;
    try {
      const cachedEntry = await this.redisClient.get(redisKey);
      if (cachedEntry) {
        const parsed = JSON.parse(cachedEntry) as { requestHash?: unknown; orderId?: unknown };
        if (parsed.requestHash === requestHash && typeof parsed.orderId === 'string') {
          cachedOrderId = parsed.orderId;
        }
      }
    } catch {
      // Redis is an optional hint only. Durable idempotency is enforced by PostgreSQL.
    }

    const order = await this.ordersService.create(tenantId, userId, canonicalOrderInput, {
      ...orderContext,
      checkoutIdempotency: { keyHash, requestHash, cachedOrderId },
    });
    try {
      await this.redisClient.set(
        redisKey,
        JSON.stringify({ requestHash, orderId: order.id }),
        'EX',
        86400,
      );
    } catch {
      // A cache write failure must never change the committed checkout result.
    }
    return order;
  }
}
