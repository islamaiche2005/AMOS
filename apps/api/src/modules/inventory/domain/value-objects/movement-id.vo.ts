export class MovementId {
  private constructor(private readonly value: string) {}

  static create(value: string): MovementId {
    if (!value) throw new Error('MovementId cannot be empty');
    return new MovementId(value);
  }

  getValue(): string {
    return this.value;
  }

  equals(other: MovementId): boolean {
    return this.value === other.getValue();
  }
}
