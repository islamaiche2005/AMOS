import { ReservationId } from '../value-objects/reservation-id.vo';
import { StockQuantity } from '../value-objects/stock-quantity.vo';

export class InventoryReservation {
  private constructor(
    private readonly id: ReservationId,
    private readonly quantity: StockQuantity,
    private readonly referenceId: string, // e.g. OrderId
    private readonly expiresAt?: Date,
    private isCommitted: boolean = false,
    private readonly createdAt: Date = new Date(),
    private updatedAt: Date = new Date(),
  ) {}

  static create(
    id: ReservationId,
    quantity: StockQuantity,
    referenceId: string,
    expiresAt?: Date,
  ): InventoryReservation {
    return new InventoryReservation(id, quantity, referenceId, expiresAt, false, new Date(), new Date());
  }

  getId(): ReservationId {
    return this.id;
  }

  getQuantity(): StockQuantity {
    return this.quantity;
  }

  getReferenceId(): string {
    return this.referenceId;
  }

  getExpiresAt(): Date | undefined {
    return this.expiresAt;
  }

  getIsCommitted(): boolean {
    return this.isCommitted;
  }

  commit(): void {
    if (this.isCommitted) {
      throw new Error('Reservation is already committed.');
    }
    this.isCommitted = true;
    this.updatedAt = new Date();
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getUpdatedAt(): Date {
    return this.updatedAt;
  }
}
