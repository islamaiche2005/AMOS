import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import cookieParser from 'cookie-parser';
import { resolveCorsOrigins } from './config/cors-origins';
import { Request, Response, static as expressStatic } from 'express';
import * as path from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const apiPrefix = configService.get<string>('API_PREFIX', 'api');
  app.setGlobalPrefix(apiPrefix);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: configService.get<string>('API_VERSION', '1'),
  });

  app.enableCors({
    origin: resolveCorsOrigins(
      configService.get<string>('CORS_ORIGINS'),
      configService.get<string>('NODE_ENV', 'development'),
    ),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Id', 'x-csrf-token', 'Idempotency-Key'],
  });

  app.use(cookieParser());

  const storageDriver = configService.get<string>('STORAGE_DRIVER', 'LOCAL').toUpperCase();
  if (storageDriver === 'LOCAL') {
    const storagePath = path.resolve(configService.get<string>('STORAGE_LOCAL_PATH', './uploads'));
    app.use(
      '/uploads',
      expressStatic(storagePath, {
        dotfiles: 'deny',
        index: false,
        immutable: true,
        maxAge: '1y',
        setHeaders(response) {
          response.setHeader('X-Content-Type-Options', 'nosniff');
        },
      }),
      (_request: Request, response: Response) => {
        response.setHeader('X-Content-Type-Options', 'nosniff');
        response.sendStatus(404);
      },
    );
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  const port = configService.get<number>('PORT', 4000);
  await app.listen(port);
  console.log(`\n🚀 AMOS API is running on: http://localhost:${port}/${apiPrefix}/v1`);
  console.log(`📋 Environment: ${configService.get<string>('NODE_ENV', 'development')}`);
}

bootstrap();
