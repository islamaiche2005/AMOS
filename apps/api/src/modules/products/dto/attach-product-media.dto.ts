import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';

export class AttachProductMediaDto {
  @ApiProperty({ description: 'List of media IDs to attach to the product', type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  mediaIds!: string[];
}
