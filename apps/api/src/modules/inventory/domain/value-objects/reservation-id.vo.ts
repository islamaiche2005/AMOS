export class ReservationId {
  private constructor(private readonly id: string) {}

  static create(id: string): ReservationId {
    if (!id || id.trim().length === 0) {
      throw new Error('ReservationId cannot be empty');
    }
    return new ReservationId(id);
  }

  getValue(): string {
    return this.id;
  }

  equals(other: ReservationId): boolean {
    return this.id === other.getValue();
  }
}
