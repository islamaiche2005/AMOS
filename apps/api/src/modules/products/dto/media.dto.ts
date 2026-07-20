import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsEnum, IsArray } from 'class-validator';
import { ProductMediaType } from '../domain/enums/product-media-type.enum';

export class AddMediaDto {
  @IsString()
  @IsNotEmpty()
  storageProvider!: string;

  @IsString()
  @IsNotEmpty()
  storageKey!: string;

  @IsString()
  @IsNotEmpty()
  url!: string;

  @IsEnum(ProductMediaType)
  @IsNotEmpty()
  type!: ProductMediaType;

  @IsString()
  @IsOptional()
  altText?: string;

  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean;
}

export class RemoveMediaDto {
  @IsString()
  @IsNotEmpty()
  mediaId!: string;
}

export class ReorderMediaDto {
  @IsArray()
  @IsString({ each: true })
  mediaIds!: string[];
}
