import { InvalidProductDimensionsException } from '../exceptions/product.exceptions';

export class ProductDimensions {
  constructor(
    public readonly length: number,
    public readonly width: number,
    public readonly height: number,
    public readonly unit: string = 'cm',
  ) {
    this.validate();
  }

  private validate(): void {
    if (this.length < 0 || this.width < 0 || this.height < 0) {
      throw new InvalidProductDimensionsException('Dimensions cannot be negative.');
    }
    if (!this.unit) {
      throw new InvalidProductDimensionsException('Dimension unit is required.');
    }
  }
}
