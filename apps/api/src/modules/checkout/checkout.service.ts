import { Injectable, Inject, ConflictException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service';
import { CheckoutRequestDto } from './dto/checkout-request.dto';
import { REDIS_CLIENT } from '../../common/redis/redis.module';
import Redis from 'ioredis';
import * as crypto from 'crypto';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly ordersService: OrdersService,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
  ) {}

  private generateRequestFingerprint(dto: CheckoutRequestDto): string {
    const payload = JSON.stringify(dto);
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  async processCheckout(tenantId: string, idempotencyKey: string, dto: CheckoutRequestDto) {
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

    // 2. Delegate to OrdersService.create (which handles pricing, inventory, and transaction)
    try {
      const order = await this.ordersService.create(tenantId, dto);
      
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
