import { InventoryId } from './value-objects/inventory-id.vo';
import { WarehouseId } from './value-objects/warehouse-id.vo';
import { StockQuantity } from './value-objects/stock-quantity.vo';
import { InventoryStatus } from './enums/inventory-status.enum';
import { InventoryReservation } from './entities/inventory-reservation.entity';
import { StockMovement } from './entities/stock-movement.entity';
import { ReservationId } from './value-objects/reservation-id.vo';
import { MovementType } from './enums/movement-type.enum';
import { InsufficientStockException, ReservationNotFoundException } from './exceptions/inventory.exceptions';
import { InventoryAdjustment } from './entities/inventory-adjustment.entity';
import { AdjustmentReason } from './enums/adjustment-reason.enum';

// Unique ID generator stub. In a real environment, use uuid/v4.
const generateId = () => Math.random().toString(36).substring(2, 15);

export class Inventory {
  private constructor(
    private readonly id: InventoryId,
    private readonly variantId: string,
    private readonly warehouseId: WarehouseId,
    private physicalStock: StockQuantity,
    private status: InventoryStatus,
    private readonly reservations: InventoryReservation[],
    private readonly adjustments: InventoryAdjustment[],
    private readonly movements: StockMovement[],
    private readonly createdAt: Date,
    private updatedAt: Date,
  ) {}

  static create(
    id: InventoryId,
    variantId: string,
    warehouseId: WarehouseId,
    initialStock: StockQuantity,
  ): Inventory {
    const status = initialStock.getValue() > 0 ? InventoryStatus.IN_STOCK : InventoryStatus.OUT_OF_STOCK;
    const inventory = new Inventory(
      id,
      variantId,
      warehouseId,
      initialStock,
      status,
      [],
      [],
      [],
      new Date(),
      new Date(),
    );

    if (initialStock.getValue() > 0) {
      inventory.movements.push(
        StockMovement.record(generateId(), MovementType.RECEIVE, initialStock)
      );
    }

    return inventory;
  }

  // Reconstruction from persistence
  static reconstruct(
    id: InventoryId,
    variantId: string,
    warehouseId: WarehouseId,
    physicalStock: StockQuantity,
    status: InventoryStatus,
    reservations: InventoryReservation[],
    adjustments: InventoryAdjustment[],
    movements: StockMovement[],
    createdAt: Date,
    updatedAt: Date,
  ): Inventory {
    return new Inventory(id, variantId, warehouseId, physicalStock, status, reservations, adjustments, movements, createdAt, updatedAt);
  }

  getId(): InventoryId {
    return this.id;
  }

  getVariantId(): string {
    return this.variantId;
  }

  getWarehouseId(): WarehouseId {
    return this.warehouseId;
  }

  getPhysicalStock(): StockQuantity {
    return this.physicalStock;
  }

  getAvailableStock(): StockQuantity {
    const reservedSum = this.reservations
      .filter((r) => !r.getIsCommitted())
      .reduce((sum, r) => sum + r.getQuantity().getValue(), 0);
      
    return this.physicalStock.subtract(reservedSum);
  }

  getStatus(): InventoryStatus {
    return this.status;
  }

  getReservations(): InventoryReservation[] {
    return [...this.reservations];
  }

  getAdjustments(): InventoryAdjustment[] {
    return [...this.adjustments];
  }

  getMovements(): StockMovement[] {
    return [...this.movements];
  }

  reserveStock(reservationId: ReservationId, quantity: StockQuantity, referenceId: string, expiresAt?: Date): void {
    if (this.reservations.some(r => r.getId().equals(reservationId))) {
      throw new Error(`Reservation ${reservationId.getValue()} already exists.`);
    }

    const available = this.getAvailableStock();
    if (!available.isGreaterThanOrEqual(quantity)) {
      throw new InsufficientStockException(`Cannot reserve ${quantity.getValue()} items. Only ${available.getValue()} available.`);
    }

    const reservation = InventoryReservation.create(reservationId, quantity, referenceId, expiresAt);
    this.reservations.push(reservation);
    this.movements.push(StockMovement.record(generateId(), MovementType.RESERVE, quantity, reservationId.getValue()));
    
    this.updateStatusAndTimestamp();
  }

  commitReservation(reservationId: ReservationId): void {
    const reservation = this.reservations.find(r => r.getId().equals(reservationId));
    if (!reservation) {
      throw new ReservationNotFoundException(reservationId.getValue());
    }

    reservation.commit();
    this.physicalStock = this.physicalStock.subtract(reservation.getQuantity().getValue());
    this.movements.push(StockMovement.record(generateId(), MovementType.CONSUME, reservation.getQuantity(), reservationId.getValue()));
    
    this.updateStatusAndTimestamp();
  }

  releaseReservation(reservationId: ReservationId): void {
    const index = this.reservations.findIndex(r => r.getId().equals(reservationId));
    if (index === -1) {
      throw new ReservationNotFoundException(reservationId.getValue());
    }

    const reservation = this.reservations[index];
    if (reservation.getIsCommitted()) {
      throw new Error('Cannot release a committed reservation.');
    }

    this.reservations.splice(index, 1);
    this.movements.push(StockMovement.record(generateId(), MovementType.RELEASE, reservation.getQuantity(), reservationId.getValue()));
    
    this.updateStatusAndTimestamp();
  }

  adjustStock(reason: AdjustmentReason, quantityChange: number, note?: string): void {
    const adjustmentId = generateId();
    const adjustment = InventoryAdjustment.create(adjustmentId, reason, quantityChange, note);
    this.adjustments.push(adjustment);

    if (quantityChange > 0) {
      this.physicalStock = this.physicalStock.add(quantityChange);
      this.movements.push(StockMovement.record(generateId(), MovementType.ADJUSTMENT, StockQuantity.create(quantityChange), adjustmentId));
    } else if (quantityChange < 0) {
      const absoluteChange = Math.abs(quantityChange);
      
      // Ensure we don't adjust below reserved stock capacity
      const available = this.getAvailableStock();
      if (absoluteChange > available.getValue()) {
        throw new InsufficientStockException(`Cannot deduct ${absoluteChange} from physical stock. It would invalidate existing reservations.`);
      }

      this.physicalStock = this.physicalStock.subtract(absoluteChange);
      this.movements.push(StockMovement.record(generateId(), MovementType.ADJUSTMENT, StockQuantity.create(absoluteChange), adjustmentId));
    }

    this.updateStatusAndTimestamp();
  }

  private updateStatusAndTimestamp(): void {
    this.updatedAt = new Date();
    const available = this.getAvailableStock().getValue();
    
    if (available === 0) {
      this.status = InventoryStatus.OUT_OF_STOCK;
    } else if (available < 10) { // Arbitrary low stock threshold
      this.status = InventoryStatus.LOW_STOCK;
    } else {
      this.status = InventoryStatus.IN_STOCK;
    }
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getUpdatedAt(): Date {
    return this.updatedAt;
  }
}
