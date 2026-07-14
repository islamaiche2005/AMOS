import { IsString, IsOptional, IsObject, MaxLength, Matches } from 'class-validator';

export class CreateWarehouseDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Z0-9_-]+$/, {
    message: 'Code must only contain uppercase letters, numbers, hyphens, and underscores',
  })
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsObject()
  address?: Record<string, any>;
}
