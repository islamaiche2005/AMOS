import { ProductStatus } from '../enums/product-status.enum';
import { ProductType } from '../enums/product-type.enum';
import { ProductVisibility } from '../enums/product-visibility.enum';
import { ProductDimensions } from '../models/product-dimensions.model';
import { ProductPricing } from '../models/product-pricing.model';
import { ProductSeo } from '../models/product-seo.model';
import { ProductSlug } from '../models/product-slug.model';
import { ProductWeight } from '../models/product-weight.model';
import { ProductMedia } from './product-media.entity';
import { ProductVariant } from './product-variant.entity';
import { DuplicateVariantSkuException } from '../exceptions/product.exceptions';

export class Product {
  private readonly _variants: Map<string, ProductVariant> = new Map();
  private readonly _media: Map<string, ProductMedia> = new Map();
  private readonly _categoryReferences: Set<string> = new Set();

  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly slug: ProductSlug,
    public readonly description: string,
    public readonly status: ProductStatus,
    public readonly type: ProductType,
    public readonly visibility: ProductVisibility,
    public readonly pricing: ProductPricing,
    public readonly seo?: ProductSeo,
    public readonly shortDescription?: string,
    public readonly brandReference?: string,
    public readonly dimensions?: ProductDimensions,
    public readonly weight?: ProductWeight,
    public readonly createdAt: Date = new Date(),
    public readonly updatedAt: Date = new Date(),
  ) {}

  public get variants(): ProductVariant[] {
    return Array.from(this._variants.values());
  }

  public get media(): ProductMedia[] {
    return Array.from(this._media.values());
  }

  public get categoryReferences(): string[] {
    return Array.from(this._categoryReferences);
  }

  public addVariant(variant: ProductVariant): void {
    const existing = this.variants.find((v) => v.sku === variant.sku);
    if (existing && existing.id !== variant.id) {
      throw new DuplicateVariantSkuException(variant.sku);
    }
    this._variants.set(variant.id, variant);
  }

  public addMedia(media: ProductMedia): void {
    this._media.set(media.id, media);
  }

  public addCategoryReference(categoryId: string): void {
    this._categoryReferences.add(categoryId);
  }
}
