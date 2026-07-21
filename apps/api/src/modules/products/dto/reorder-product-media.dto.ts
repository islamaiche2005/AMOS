import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';

export class ReorderProductMediaDto {
  @ApiProperty({ description: 'Ordered list of media IDs', type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  mediaIds!: string[];
}
