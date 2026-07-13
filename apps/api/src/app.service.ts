import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealthStatus() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'amos-api',
      version: '0.1.0',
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
