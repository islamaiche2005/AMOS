import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './common/redis/redis.module';

@Injectable()
export class AppService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async getHealthStatus() {
    let queueHealthy = false;
    try {
      const ping = await this.redis.ping();
      queueHealthy = ping === 'PONG';
    } catch (_error) {
      queueHealthy = false;
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'amos-api',
      version: '0.1.0',
      queue: {
        healthy: queueHealthy,
      },
    };
  }

  getAppInfo() {
    return {
      name: 'AMOS API',
      description: 'Multi-Tenant SaaS E-Commerce Operations Platform for Algeria',
      version: '0.1.0',
      documentation: '/api/v1/docs',
    };
  }
}
