import { InvalidProductPricingException } from '../exceptions/product.exceptions';

export class ProductPricing {
  constructor(
    public readonly basePrice: number,
    public readonly currency: string,
    public readonly compareAtPrice?: number,
    public readonly costPrice?: number,
    public readonly isTaxable: boolean = true,
  ) {
    this.validate();
  }

  private validate(): void {
    if (this.basePrice < 0) {
      throw new InvalidProductPricingException('Base price cannot be negative.');
    }
    if (this.compareAtPrice !== undefined && this.compareAtPrice < 0) {
      throw new InvalidProductPricingException('Compare-at price cannot be negative.');
    }
    if (this.compareAtPrice !== undefined && this.compareAtPrice <= this.basePrice) {
      throw new InvalidProductPricingException('Compare-at price must be greater than base price.');
    }
    if (this.costPrice !== undefined && this.costPrice < 0) {
      throw new InvalidProductPricingException('Cost price cannot be negative.');
    }
    if (!this.currency || this.currency.trim().length !== 3) {
      throw new InvalidProductPricingException('Currency must be a valid 3-letter ISO code.');
    }
  }
}
