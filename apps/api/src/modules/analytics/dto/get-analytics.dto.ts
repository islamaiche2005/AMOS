import { IsOptional, IsDateString, IsEnum } from 'class-validator';

export enum AnalyticsInterval {
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
}

export class GetAnalyticsDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsEnum(AnalyticsInterval)
  interval?: AnalyticsInterval;
}
