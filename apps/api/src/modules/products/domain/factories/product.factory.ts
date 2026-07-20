import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { ProductMedia } from '../entities/product-media.entity';
import { ProductPricing } from '../models/product-pricing.model';
import { ProductSlug } from '../models/product-slug.model';
import { ProductStatus } from '../enums/product-status.enum';
import { ProductType } from '../enums/product-type.enum';
import { ProductVisibility } from '../enums/product-visibility.enum';
import { ProductMediaType } from '../enums/product-media-type.enum';
import { ProductAttribute } from '../models/product-attribute.model';

export class ProductFactory {
  public static createProduct(
    id: string,
    name: string,
    slugValue: string,
    description: string,
    pricingParams: { basePrice: number; currency: string; compareAtPrice?: number; costPrice?: number; isTaxable?: boolean },
    type: ProductType = ProductType.PHYSICAL,
  ): Product {
    const slug = new ProductSlug(slugValue);
    const pricing = new ProductPricing(
      pricingParams.basePrice,
      pricingParams.currency,
      pricingParams.compareAtPrice,
      pricingParams.costPrice,
      pricingParams.isTaxable !== undefined ? pricingParams.isTaxable : true,
    );

    return new Product(
      id,
      name,
      slug,
      description,
      ProductStatus.DRAFT,
      type,
      ProductVisibility.HIDDEN,
      pricing,
    );
  }

  public static createVariant(
    id: string,
    sku: string,
    attributes: { key: string; value: string }[] = [],
    stockReference?: string,
    priceOverrideParams?: { basePrice: number; currency: string; compareAtPrice?: number; costPrice?: number; isTaxable?: boolean },
  ): ProductVariant {
    const productAttributes = attributes.map((a) => new ProductAttribute(a.key, a.value));
    
    let priceOverride: ProductPricing | undefined;
    if (priceOverrideParams) {
      priceOverride = new ProductPricing(
        priceOverrideParams.basePrice,
        priceOverrideParams.currency,
        priceOverrideParams.compareAtPrice,
        priceOverrideParams.costPrice,
        priceOverrideParams.isTaxable !== undefined ? priceOverrideParams.isTaxable : true,
      );
    }

    return new ProductVariant(
      id,
      sku,
      ProductStatus.ACTIVE,
      productAttributes,
      priceOverride,
      stockReference,
    );
  }

  public static createMedia(
    id: string,
    storageProvider: string,
    storageKey: string,
    url: string,
    type: ProductMediaType = ProductMediaType.IMAGE,
    altText?: string,
    displayOrder: number = 0,
    isPrimary: boolean = false,
  ): ProductMedia {
    return new ProductMedia(
      id,
      storageProvider,
      storageKey,
      url,
      type,
      altText,
      displayOrder,
      isPrimary,
    );
  }
}
