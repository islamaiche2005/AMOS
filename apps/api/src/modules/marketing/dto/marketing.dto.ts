import { IsString, IsOptional, IsBoolean, IsObject, IsEnum, IsDateString } from 'class-validator';

export class CreatePixelDto {
  @IsString()
  provider!: string;

  @IsString()
  pixelId!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  settings?: any;
}

export class UpdatePixelDto {
  @IsOptional()
  @IsString()
  provider?: string;

  @IsOptional()
  @IsString()
  pixelId?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  settings?: any;
}

export enum AnalyticsRange {
  TODAY = 'today',
  LAST_7D = '7d',
  LAST_30D = '30d',
  THIS_MONTH = 'thisMonth',
  THIS_YEAR = 'thisYear',
  CUSTOM = 'custom',
}

export class GetMarketingAnalyticsDto {
  @IsOptional()
  @IsEnum(AnalyticsRange)
  range?: AnalyticsRange;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}
