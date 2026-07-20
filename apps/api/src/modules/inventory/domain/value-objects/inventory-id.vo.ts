export class InventoryId {
  private constructor(private readonly id: string) {}

  static create(id: string): InventoryId {
    if (!id || id.trim().length === 0) {
      throw new Error('InventoryId cannot be empty');
    }
    return new InventoryId(id);
  }

  getValue(): string {
    return this.id;
  }

  equals(other: InventoryId): boolean {
    return this.id === other.getValue();
  }
}
