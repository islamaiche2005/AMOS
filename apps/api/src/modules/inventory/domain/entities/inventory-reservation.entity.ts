import { ReservationId } from '../value-objects/reservation-id.vo';
import { InventoryId } from '../value-objects/inventory-id.vo';
import { StockQuantity } from '../value-objects/stock-quantity.vo';
import { ReservationStatus } from '../enums/reservation-status.enum';
import { InventoryReferenceType } from '../enums/inventory-reference-type.enum';

export class InventoryReservation {
  private constructor(
    private readonly id: ReservationId,
    private readonly tenantId: string,
    private readonly inventoryId: InventoryId,
    private readonly quantity: StockQuantity,
    private status: ReservationStatus,
    private readonly referenceType: InventoryReferenceType,
    private readonly referenceId: string,
    private expiresAt: Date | null,
    private readonly createdBy: string | null,
    private readonly createdAt: Date,
    private updatedAt: Date,
  ) {}

  static create(
    id: ReservationId,
    tenantId: string,
    inventoryId: InventoryId,
    quantity: StockQuantity,
    referenceType: InventoryReferenceType,
    referenceId: string,
    expiresAt: Date | null = null,
    createdBy: string | null = null,
  ): InventoryReservation {
    return new InventoryReservation(
      id,
      tenantId,
      inventoryId,
      quantity,
      ReservationStatus.CREATED,
      referenceType,
      referenceId,
      expiresAt,
      createdBy,
      new Date(),
      new Date(),
    );
  }

  static reconstruct(
    id: ReservationId,
    tenantId: string,
    inventoryId: InventoryId,
    quantity: StockQuantity,
    status: ReservationStatus,
    referenceType: InventoryReferenceType,
    referenceId: string,
    expiresAt: Date | null,
    createdBy: string | null,
    createdAt: Date,
    updatedAt: Date,
  ): InventoryReservation {
    return new InventoryReservation(
      id, tenantId, inventoryId, quantity, status, referenceType, referenceId,
      expiresAt, createdBy, createdAt, updatedAt
    );
  }

  getId(): ReservationId { return this.id; }
  getTenantId(): string { return this.tenantId; }
  getInventoryId(): InventoryId { return this.inventoryId; }
  getQuantity(): StockQuantity { return this.quantity; }
  getStatus(): ReservationStatus { return this.status; }
  getReferenceType(): InventoryReferenceType { return this.referenceType; }
  getReferenceId(): string { return this.referenceId; }
  getExpiresAt(): Date | null { return this.expiresAt; }

  confirm(): void {
    if (this.status !== ReservationStatus.CREATED) {
      throw new Error('Can only confirm CREATED reservations.');
    }
    this.status = ReservationStatus.CONFIRMED;
    this.updatedAt = new Date();
  }

  release(): void {
    if (this.status === ReservationStatus.RELEASED || this.status === ReservationStatus.CANCELLED) {
      throw new Error('Reservation is already inactive.');
    }
    this.status = ReservationStatus.RELEASED;
    this.updatedAt = new Date();
  }

  expire(): void {
    if (this.status !== ReservationStatus.CREATED && this.status !== ReservationStatus.CONFIRMED) {
      throw new Error('Can only expire active reservations.');
    }
    this.status = ReservationStatus.EXPIRED;
    this.updatedAt = new Date();
  }

  cancel(): void {
    this.status = ReservationStatus.CANCELLED;
    this.updatedAt = new Date();
  }
}
