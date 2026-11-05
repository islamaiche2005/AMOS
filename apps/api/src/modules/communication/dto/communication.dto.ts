import { IsString, IsNotEmpty, IsArray, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PreviewMessageDto {
  @ApiProperty({ description: 'The template ID or code to use for preview' })
  @IsString()
  @IsNotEmpty()
  templateId!: string;
}

export class BulkPreviewMessageDto {
  @ApiProperty({ description: 'Array of order IDs' })
  @IsArray()
  @IsString({ each: true })
  orderIds!: string[];

  @ApiProperty({ description: 'The template ID or code to use for preview' })
  @IsString()
  @IsNotEmpty()
  templateId!: string;
}

export class MarkNotifiedDto {
  @ApiProperty({ description: 'The template ID or code that was used' })
  @IsString()
  @IsNotEmpty()
  templateId!: string;

  @ApiPropertyOptional({ description: 'Force notify even if cooldown has not passed' })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

export class BulkMarkNotifiedDto {
  @ApiProperty({ description: 'Array of order IDs' })
  @IsArray()
  @IsString({ each: true })
  orderIds!: string[];

  @ApiProperty({ description: 'The template ID or code that was used' })
  @IsString()
  @IsNotEmpty()
  templateId!: string;

  @ApiPropertyOptional({ description: 'Force notify even if cooldown has not passed' })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

