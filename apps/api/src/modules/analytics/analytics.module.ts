import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { AnalyticsDashboardController } from './analytics-dashboard.controller';
import { AnalyticsDashboardService } from './analytics-dashboard.service';

@Module({
  controllers: [AnalyticsController, AnalyticsDashboardController],
  providers: [AnalyticsService, AnalyticsDashboardService],
  exports: [AnalyticsService, AnalyticsDashboardService],
})
export class AnalyticsModule {}
