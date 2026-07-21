import { IsString, IsOptional } from 'class-validator';

export class UpdateOrderStateDto {
  @IsString()
  @IsOptional()
  reason?: string;

  @IsString()
  @IsOptional()
  actor?: string;
}
