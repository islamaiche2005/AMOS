import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadProductMediaDto {
  @ApiPropertyOptional({ description: 'Accessible alternative text for the product image', maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  altText?: string;
}
