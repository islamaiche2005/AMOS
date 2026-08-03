import { TransferId } from './value-objects/transfer-id.vo';
import { WarehouseId } from './value-objects/warehouse-id.vo';
import { StockQuantity } from './value-objects/stock-quantity.vo';
import { TransferStatus } from './enums/transfer-status.enum';

export class InventoryTransfer {
  private constructor(
    private readonly id: TransferId,
    private readonly tenantId: string,
    private readonly sourceWarehouseId: WarehouseId,
    private readonly destinationWarehouseId: WarehouseId,
    private readonly variantId: string,
    private quantity: StockQuantity,
    private status: TransferStatus,
    private reference: string | null,
    private expectedArrivalAt: Date | null,
    
    private readonly createdBy: string | null,
    private approvedBy: string | null,
    private approvedAt: Date | null,
    private receivedBy: string | null,
    private receivedAt: Date | null,
    private completedBy: string | null,
    private completedAt: Date | null,
    private cancelledBy: string | null,
    private cancelledAt: Date | null,

    private readonly createdAt: Date,
    private updatedAt: Date,
  ) {}

  static create(
    id: TransferId,
    tenantId: string,
    sourceWarehouseId: WarehouseId,
    destinationWarehouseId: WarehouseId,
    variantId: string,
    quantity: StockQuantity,
    reference: string | null = null,
    expectedArrivalAt: Date | null = null,
    createdBy: string | null = null,
  ): InventoryTransfer {
    return new InventoryTransfer(
      id,
      tenantId,
      sourceWarehouseId,
      destinationWarehouseId,
      variantId,
      quantity,
      TransferStatus.DRAFT,
      reference,
      expectedArrivalAt,
      createdBy,
      null, null, null, null, null, null, null, null,
      new Date(),
      new Date(),
    );
  }

  static reconstruct(
    id: TransferId,
    tenantId: string,
    sourceWarehouseId: WarehouseId,
    destinationWarehouseId: WarehouseId,
    variantId: string,
    quantity: StockQuantity,
    status: TransferStatus,
    reference: string | null,
    expectedArrivalAt: Date | null,
    createdBy: string | null,
    approvedBy: string | null,
    approvedAt: Date | null,
    receivedBy: string | null,
    receivedAt: Date | null,
    completedBy: string | null,
    completedAt: Date | null,
    cancelledBy: string | null,
    cancelledAt: Date | null,
    createdAt: Date,
    updatedAt: Date,
  ): InventoryTransfer {
    return new InventoryTransfer(
      id, tenantId, sourceWarehouseId, destinationWarehouseId, variantId,
      quantity, status, reference, expectedArrivalAt,
      createdBy, approvedBy, approvedAt, receivedBy, receivedAt,
      completedBy, completedAt, cancelledBy, cancelledAt,
      createdAt, updatedAt
    );
  }

  // Getters
  getId(): TransferId { return this.id; }
  getTenantId(): string { return this.tenantId; }
  getSourceWarehouseId(): WarehouseId { return this.sourceWarehouseId; }
  getDestinationWarehouseId(): WarehouseId { return this.destinationWarehouseId; }
  getVariantId(): string { return this.variantId; }
  getQuantity(): StockQuantity { return this.quantity; }
  getStatus(): TransferStatus { return this.status; }
  getReference(): string | null { return this.reference; }
  getExpectedArrivalAt(): Date | null { return this.expectedArrivalAt; }

  // Actions
  submit(): void {
    if (this.status !== TransferStatus.DRAFT) {
      throw new Error(`Cannot submit transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.PENDING;
    this.markUpdated();
  }

  approve(actorId: string): void {
    if (this.status !== TransferStatus.PENDING) {
      throw new Error(`Cannot approve transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.APPROVED;
    this.approvedBy = actorId;
    this.approvedAt = new Date();
    this.markUpdated();
  }

  startPicking(): void {
    if (this.status !== TransferStatus.APPROVED) {
      throw new Error(`Cannot start picking transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.PICKING;
    this.markUpdated();
  }

  pack(): void {
    if (this.status !== TransferStatus.PICKING) {
      throw new Error(`Cannot pack transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.PACKED;
    this.markUpdated();
  }

  ship(): void {
    if (this.status !== TransferStatus.PACKED && this.status !== TransferStatus.APPROVED) {
      throw new Error(`Cannot ship transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.IN_TRANSIT;
    this.markUpdated();
  }

  receive(actorId: string): void {
    if (this.status !== TransferStatus.IN_TRANSIT) {
      throw new Error(`Cannot receive transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.RECEIVED;
    this.receivedBy = actorId;
    this.receivedAt = new Date();
    this.markUpdated();
  }

  complete(actorId: string): void {
    if (this.status !== TransferStatus.RECEIVED) {
      throw new Error(`Cannot complete transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.COMPLETED;
    this.completedBy = actorId;
    this.completedAt = new Date();
    this.markUpdated();
  }

  cancel(actorId: string): void {
    if (this.status === TransferStatus.COMPLETED || this.status === TransferStatus.CANCELLED) {
      throw new Error(`Cannot cancel transfer in ${this.status} status.`);
    }
    this.status = TransferStatus.CANCELLED;
    this.cancelledBy = actorId;
    this.cancelledAt = new Date();
    this.markUpdated();
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}
