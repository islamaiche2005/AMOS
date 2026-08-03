export class TransferId {
  private constructor(private readonly value: string) {}

  static create(value: string): TransferId {
    if (!value) throw new Error('TransferId cannot be empty');
    return new TransferId(value);
  }

  getValue(): string {
    return this.value;
  }

  equals(other: TransferId): boolean {
    return this.value === other.getValue();
  }
}
