import { Controller, Get, Version } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Version('1') @Get('overview') async getOverview() { return { message: 'Analytics overview — Phase 4' }; }
  @Version('1') @Get('revenue') async getRevenue() { return { message: 'Revenue analytics — Phase 4' }; }
  @Version('1') @Get('orders') async getOrderAnalytics() { return { message: 'Order analytics — Phase 4' }; }
}
