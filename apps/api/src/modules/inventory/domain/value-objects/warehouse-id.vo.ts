export class WarehouseId {
  private constructor(private readonly id: string) {}

  static create(id: string): WarehouseId {
    if (!id || id.trim().length === 0) {
      throw new Error('WarehouseId cannot be empty');
    }
    return new WarehouseId(id);
  }

  getValue(): string {
    return this.id;
  }

  equals(other: WarehouseId): boolean {
    return this.id === other.getValue();
  }
}
