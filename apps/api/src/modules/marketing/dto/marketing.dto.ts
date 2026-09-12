import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreatePixelDto {
  @IsString()
  @IsIn(['meta', 'tiktok', 'snapchat', 'google'])
  provider!: string;

  @IsString()
  @MaxLength(255)
  pixelId!: string;

  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class UpdatePixelDto {
  @IsOptional()
  @IsString()
  @IsIn(['meta', 'tiktok', 'snapchat', 'google'])
  provider?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  pixelId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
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
