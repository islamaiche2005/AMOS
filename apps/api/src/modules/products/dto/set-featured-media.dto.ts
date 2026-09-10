import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SetFeaturedMediaDto {
  @ApiProperty({ description: 'The media ID to set as featured for the product' })
  @IsUUID('4')
  mediaId!: string;
}
