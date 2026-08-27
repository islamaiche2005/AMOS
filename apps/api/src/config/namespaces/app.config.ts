import { registerAs } from '@nestjs/config';
import { resolveCorsOrigins } from '../cors-origins';

export const appConfig = registerAs('app', () => {
  const nodeEnv = process.env.NODE_ENV || 'development';

  return {
    nodeEnv,
    port: parseInt(process.env.PORT || '4000', 10),
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
    api: {
      prefix: process.env.API_PREFIX || 'api',
      version: process.env.API_VERSION || 'v1',
      rateLimitTtl: parseInt(process.env.API_RATE_LIMIT_TTL || '60', 10),
      rateLimitMax: parseInt(process.env.API_RATE_LIMIT_MAX || '100', 10),
    },
    cors: {
      origins: resolveCorsOrigins(process.env.CORS_ORIGINS, nodeEnv),
    },
  };
});
