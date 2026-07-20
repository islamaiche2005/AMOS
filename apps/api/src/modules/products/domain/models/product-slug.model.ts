import { InvalidProductSlugException } from '../exceptions/product.exceptions';

export class ProductSlug {
  public readonly value: string;

  constructor(value: string) {
    this.value = value.toLowerCase().trim();
    this.validate();
  }

  private validate(): void {
    if (!this.value) {
      throw new InvalidProductSlugException('Slug cannot be empty.');
    }
    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    if (!slugRegex.test(this.value)) {
      throw new InvalidProductSlugException('Slug must contain only lowercase alphanumeric characters and hyphens.');
    }
  }
}
