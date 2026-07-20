import { NegativeStockException } from '../exceptions/inventory.exceptions';

export class StockQuantity {
  private constructor(private readonly value: number) {}

  static create(value: number): StockQuantity {
    if (value < 0) {
      throw new NegativeStockException('Stock quantity cannot be negative.');
    }
    return new StockQuantity(value);
  }

  getValue(): number {
    return this.value;
  }

  add(amount: number): StockQuantity {
    return StockQuantity.create(this.value + amount);
  }

  subtract(amount: number): StockQuantity {
    return StockQuantity.create(this.value - amount);
  }

  equals(other: StockQuantity): boolean {
    return this.value === other.getValue();
  }

  isGreaterThanOrEqual(other: StockQuantity): boolean {
    return this.value >= other.getValue();
  }
}
