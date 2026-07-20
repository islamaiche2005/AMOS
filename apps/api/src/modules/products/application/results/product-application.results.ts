export interface ProductResult {
  id: string;
  name: string;
  slug: string;
  status: string;
  type: string;
  visibility: string;
  pricing: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable: boolean;
  };
  variants: ProductVariantResult[];
  media: ProductMediaResult[];
}

export interface ProductVariantResult {
  id: string;
  sku: string;
  status: string;
  attributes: { key: string; value: string }[];
  priceOverride?: {
    basePrice: number;
    currency: string;
    compareAtPrice?: number;
    costPrice?: number;
    isTaxable: boolean;
  };
  stockReference?: string;
}

export interface ProductMediaResult {
  id: string;
  url: string;
  type: string;
  altText?: string;
  displayOrder: number;
  isPrimary: boolean;
}
