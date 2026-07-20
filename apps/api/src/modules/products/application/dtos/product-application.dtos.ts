import { ProductMediaType } from '../../domain/enums/product-media-type.enum';
import { ProductType } from '../../domain/enums/product-type.enum';

export interface CreateProductDto {
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  type?: ProductType;
  basePrice: number;
  currency: string;
  compareAtPrice?: number;
  costPrice?: number;
  isTaxable?: boolean;
}

export interface UpdateProductDto {
  id: string;
  name?: string;
  description?: string;
  shortDescription?: string;
  basePrice?: number;
  compareAtPrice?: number;
}

export interface AddVariantDto {
  productId: string;
  sku: string;
  attributes: { key: string; value: string }[];
  stockReference?: string;
  priceOverride?: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable?: boolean;
  };
}

export interface UpdateVariantDto {
  productId: string;
  sku: string;
  attributes?: { key: string; value: string }[];
  stockReference?: string;
  priceOverride?: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable?: boolean;
  };
}

export interface RemoveVariantDto {
  productId: string;
  sku: string;
}

export interface AddMediaDto {
  productId: string;
  storageProvider: string;
  storageKey: string;
  url: string;
  type: ProductMediaType;
  altText?: string;
  isPrimary?: boolean;
}

export interface RemoveMediaDto {
  productId: string;
  mediaId: string;
}

export interface ReorderMediaDto {
  productId: string;
  mediaIds: string[]; // Ordered array of media IDs
}
