import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class RateLimitManager {
  private readonly logger = new Logger(RateLimitManager.name);
  // Basic in-memory rate limiting. For production, this should be backed by Redis.
  private readonly limits = new Map<string, { count: number; resetAt: number }>();

  async checkLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
    const now = Date.now();
    let record = this.limits.get(key);

    if (!record || now > record.resetAt) {
      record = { count: 0, resetAt: now + windowMs };
    }

    if (record.count >= limit) {
      this.logger.warn(`Rate limit exceeded for key: ${key}`);
      return false;
    }

    record.count += 1;
    this.limits.set(key, record);
    return true;
  }
}
