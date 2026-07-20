import { InvalidProductWeightException } from '../exceptions/product.exceptions';

export class ProductWeight {
  constructor(
    public readonly value: number,
    public readonly unit: string = 'kg',
  ) {
    this.validate();
  }

  private validate(): void {
    if (this.value < 0) {
      throw new InvalidProductWeightException('Weight cannot be negative.');
    }
    if (!this.unit) {
      throw new InvalidProductWeightException('Weight unit is required.');
    }
  }
}
