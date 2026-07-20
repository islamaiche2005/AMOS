import { ProductStatus } from '../enums/product-status.enum';
import { ProductAttribute } from '../models/product-attribute.model';
import { ProductPricing } from '../models/product-pricing.model';

export class ProductVariant {
  constructor(
    public readonly id: string,
    public readonly sku: string,
    public readonly status: ProductStatus,
    public readonly attributes: ProductAttribute[] = [],
    public readonly priceOverride?: ProductPricing,
    public readonly stockReference?: string, // e.g., inventory item ID
    public readonly barcode?: string,
    public readonly mediaReferences: string[] = [], // IDs to ProductMedia
  ) {}
}
