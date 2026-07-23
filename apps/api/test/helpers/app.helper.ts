import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
// Using require to avoid Jest ESM import SyntaxErrors in E2E
const cookieParser = require('cookie-parser');
// Relative paths assume this helper is used inside test files (e.g. apps/api/test/helpers/app.helper.ts)
const { TransformInterceptor } = require('../../src/common/interceptors/transform.interceptor');
const { HttpExceptionFilter } = require('../../src/common/filters/http-exception.filter');

export async function setupTestApp(moduleFixture: TestingModule): Promise<INestApplication> {
  const app = moduleFixture.createNestApplication();

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.use(cookieParser());

  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.init();

  return app;
}
