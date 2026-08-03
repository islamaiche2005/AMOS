import { InventoryId } from './value-objects/inventory-id.vo';
import { WarehouseId } from './value-objects/warehouse-id.vo';
import { StockQuantity } from './value-objects/stock-quantity.vo';
import { InventoryStatus } from './enums/inventory-status.enum';
import { InventoryReservation } from './entities/inventory-reservation.entity';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { ReservationId } from './value-objects/reservation-id.vo';
import { MovementId } from './value-objects/movement-id.vo';
import { MovementType } from './enums/movement-type.enum';
import { InventoryReferenceType } from './enums/inventory-reference-type.enum';
import { InsufficientStockException, ReservationNotFoundException } from './exceptions/inventory.exceptions';
import { ReservationStatus } from './enums/reservation-status.enum';

export class Inventory {
  private constructor(
    private readonly id: InventoryId,
    private readonly tenantId: string,
    private readonly warehouseId: WarehouseId,
    private readonly variantId: string,
    
    private onHand: number,
    private reserved: number,
    private available: number,
    private incoming: number,
    private allocated: number,
    private damaged: number,
    private returned: number,
    private transit: number,

    private minStockLevel: number,
    private reorderPoint: number,
    private maxStockLevel: number | null,

    private status: InventoryStatus,
    private version: number,

    private lastMovementAt: Date | null,
    private lastCountAt: Date | null,

    private readonly reservations: InventoryReservation[],
    private readonly movements: InventoryMovement[],

    private readonly createdAt: Date,
    private updatedAt: Date,
  ) {}

  static create(
    id: InventoryId,
    tenantId: string,
    warehouseId: WarehouseId,
    variantId: string,
  ): Inventory {
    return new Inventory(
      id, tenantId, warehouseId, variantId,
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, null,
      InventoryStatus.OUT_OF_STOCK, 1,
      null, null,
      [], [],
      new Date(), new Date(),
    );
  }

  static reconstruct(
    id: InventoryId,
    tenantId: string,
    warehouseId: WarehouseId,
    variantId: string,
    onHand: number,
    reserved: number,
    available: number,
    incoming: number,
    allocated: number,
    damaged: number,
    returned: number,
    transit: number,
    minStockLevel: number,
    reorderPoint: number,
    maxStockLevel: number | null,
    status: InventoryStatus,
    version: number,
    lastMovementAt: Date | null,
    lastCountAt: Date | null,
    reservations: InventoryReservation[],
    movements: InventoryMovement[],
    createdAt: Date,
    updatedAt: Date,
  ): Inventory {
    return new Inventory(
      id, tenantId, warehouseId, variantId,
      onHand, reserved, available, incoming, allocated, damaged, returned, transit,
      minStockLevel, reorderPoint, maxStockLevel,
      status, version, lastMovementAt, lastCountAt,
      reservations, movements, createdAt, updatedAt
    );
  }

  // Getters
  getId(): InventoryId { return this.id; }
  getTenantId(): string { return this.tenantId; }
  getWarehouseId(): WarehouseId { return this.warehouseId; }
  getVariantId(): string { return this.variantId; }
  getOnHand(): number { return this.onHand; }
  getReserved(): number { return this.reserved; }
  getAvailable(): number { return this.available; }
  getVersion(): number { return this.version; }
  getStatus(): InventoryStatus { return this.status; }
  getMovements(): InventoryMovement[] { return [...this.movements]; }
  getReservations(): InventoryReservation[] { return [...this.reservations]; }

  // Actions
  recordMovement(
    movementId: MovementId,
    sequenceNumber: bigint,
    type: MovementType,
    quantity: number,
    referenceType: InventoryReferenceType,
    referenceId: string | null = null,
    reason: string | null = null,
    actorId: string | null = null,
  ): void {
    const qty = StockQuantity.create(quantity);
    const qtyBefore = StockQuantity.create(this.onHand);

    // Apply movement logic depending on type
    if (type === MovementType.INITIAL || type === MovementType.PURCHASE || type === MovementType.TRANSFER_IN || type === MovementType.RETURN) {
      this.onHand += quantity;
      this.available += quantity;
    } else if (type === MovementType.SALE || type === MovementType.TRANSFER_OUT || type === MovementType.DAMAGE) {
      if (this.available < quantity) {
        throw new InsufficientStockException(`Cannot deduct ${quantity}. Available: ${this.available}`);
      }
      this.onHand -= quantity;
      this.available -= quantity;
    } else if (type === MovementType.ADJUSTMENT || type === MovementType.CORRECTION || type === MovementType.CYCLE_COUNT) {
      // Adjustment is additive or subtractive, but assuming quantity passed is positive for adding, negative for subtracting?
      // Wait, stock movement quantity is always positive, and quantity is the diff. Let's assume quantity is actual absolute quantity, and type determines direction.
      // But typically adjustments can be positive or negative. Let's assume quantity can be negative.
      this.onHand += quantity;
      this.available += quantity;
    } else if (type === MovementType.RESERVATION) {
      if (this.available < quantity) {
        throw new InsufficientStockException(`Cannot reserve ${quantity}. Available: ${this.available}`);
      }
      this.reserved += quantity;
      this.available -= quantity;
    } else if (type === MovementType.RELEASE) {
      if (this.reserved < quantity) {
        throw new Error('Cannot release more than reserved');
      }
      this.reserved -= quantity;
      this.available += quantity;
    }

    const qtyAfter = StockQuantity.create(this.onHand);

    const movement = InventoryMovement.record(
      movementId, this.tenantId, sequenceNumber, this.warehouseId, this.id, this.variantId,
      type, qty, qtyBefore, qtyAfter, referenceType, referenceId, reason, actorId
    );

    this.movements.push(movement);
    this.lastMovementAt = new Date();
    
    this.updateStatusAndTimestamp();
  }

  reserve(
    reservationId: ReservationId,
    movementId: MovementId,
    sequenceNumber: bigint,
    quantity: StockQuantity,
    referenceType: InventoryReferenceType,
    referenceId: string,
    expiresAt: Date | null = null,
    actorId: string | null = null,
  ): void {
    const q = quantity.getValue();
    if (this.available < q) {
      throw new InsufficientStockException(`Cannot reserve ${q} items. Only ${this.available} available.`);
    }

    const reservation = InventoryReservation.create(
      reservationId, this.tenantId, this.id, quantity, referenceType, referenceId, expiresAt, actorId
    );
    this.reservations.push(reservation);

    this.recordMovement(movementId, sequenceNumber, MovementType.RESERVATION, q, referenceType, referenceId, 'Reservation Created', actorId);
  }

  commitReservation(
    reservationId: ReservationId,
    movementId: MovementId,
    sequenceNumber: bigint,
    actorId: string | null = null,
  ): void {
    const reservation = this.reservations.find(r => r.getId().equals(reservationId));
    if (!reservation) throw new ReservationNotFoundException(reservationId.getValue());

    reservation.confirm();
    const q = reservation.getQuantity().getValue();

    // Committing means it leaves the warehouse.
    // The reserved qty decreases, onHand decreases, available stays same.
    this.reserved -= q;
    this.onHand -= q;

    const qty = reservation.getQuantity();
    const qtyBefore = StockQuantity.create(this.onHand + q);
    const qtyAfter = StockQuantity.create(this.onHand);

    const movement = InventoryMovement.record(
      movementId, this.tenantId, sequenceNumber, this.warehouseId, this.id, this.variantId,
      MovementType.SALE, qty, qtyBefore, qtyAfter, reservation.getReferenceType(), reservation.getReferenceId(), 'Reservation Committed', actorId
    );
    this.movements.push(movement);
    this.updateStatusAndTimestamp();
  }

  releaseReservation(
    reservationId: ReservationId,
    movementId: MovementId,
    sequenceNumber: bigint,
    actorId: string | null = null,
  ): void {
    const reservation = this.reservations.find(r => r.getId().equals(reservationId));
    if (!reservation) throw new ReservationNotFoundException(reservationId.getValue());
    if (reservation.getStatus() !== ReservationStatus.CREATED) {
      throw new Error('Can only release CREATED reservations.');
    }

    reservation.release();
    const q = reservation.getQuantity().getValue();

    this.recordMovement(movementId, sequenceNumber, MovementType.RELEASE, q, reservation.getReferenceType(), reservation.getReferenceId(), 'Reservation Released', actorId);
  }

  private updateStatusAndTimestamp(): void {
    this.version += 1;
    this.updatedAt = new Date();
    
    if (this.available <= 0) {
      this.status = InventoryStatus.OUT_OF_STOCK;
    } else if (this.available <= this.minStockLevel || (this.reorderPoint > 0 && this.available <= this.reorderPoint)) {
      this.status = InventoryStatus.LOW_STOCK;
    } else {
      this.status = InventoryStatus.HEALTHY;
    }
  }
}
