import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class SetFeaturedMediaDto {
  @ApiProperty({ description: 'The media ID to set as featured for the product' })
  @IsString()
  @IsNotEmpty()
  mediaId!: string;
}
