import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  ValidateNested,
} from 'class-validator';

export class WarehouseAddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  wilaya?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  commune?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  addressLine?: string;
}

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
  @ValidateNested()
  @Type(() => WarehouseAddressDto)
  address?: WarehouseAddressDto;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
