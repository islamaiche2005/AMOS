import { TransferId } from '../value-objects/transfer-id.vo';
import { WarehouseId } from '../value-objects/warehouse-id.vo';
import { StockQuantity } from '../value-objects/stock-quantity.vo';
import { TransferStatus } from '../enums/transfer-status.enum';

export class InventoryTransfer {
  private constructor(
    private readonly id: TransferId,
    private readonly tenantId: string,
    private readonly sourceWarehouseId: WarehouseId,
    private readonly destinationWarehouseId: WarehouseId,
    private readonly variantId: string,
    private readonly quantity: StockQuantity,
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
    createdBy: string | null = null,
    reference: string | null = null,
    expectedArrivalAt: Date | null = null,
  ): InventoryTransfer {
    return new InventoryTransfer(
      id, tenantId, sourceWarehouseId, destinationWarehouseId, variantId, quantity,
      TransferStatus.DRAFT, reference, expectedArrivalAt, createdBy,
      null, null, null, null, null, null, null, null, new Date(), new Date()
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
      id, tenantId, sourceWarehouseId, destinationWarehouseId, variantId, quantity,
      status, reference, expectedArrivalAt, createdBy, approvedBy, approvedAt,
      receivedBy, receivedAt, completedBy, completedAt, cancelledBy, cancelledAt,
      createdAt, updatedAt
    );
  }

  getId(): TransferId { return this.id; }
  getTenantId(): string { return this.tenantId; }
  getSourceWarehouseId(): WarehouseId { return this.sourceWarehouseId; }
  getDestinationWarehouseId(): WarehouseId { return this.destinationWarehouseId; }
  getVariantId(): string { return this.variantId; }
  getQuantity(): StockQuantity { return this.quantity; }
  getStatus(): TransferStatus { return this.status; }
  getReference(): string | null { return this.reference; }
  getExpectedArrivalAt(): Date | null { return this.expectedArrivalAt; }

  approve(actorId: string): void {
    if (this.status !== TransferStatus.DRAFT && this.status !== TransferStatus.PENDING) {
      throw new Error('Transfer cannot be approved in its current state.');
    }
    this.status = TransferStatus.APPROVED;
    this.approvedBy = actorId;
    this.approvedAt = new Date();
    this.updatedAt = new Date();
  }

  pack(): void {
    if (this.status !== TransferStatus.APPROVED && this.status !== TransferStatus.PICKING) {
      throw new Error('Transfer must be approved before packing.');
    }
    this.status = TransferStatus.PACKED;
    this.updatedAt = new Date();
  }

  ship(): void {
    if (this.status !== TransferStatus.PACKED) {
      throw new Error('Transfer must be packed before shipping.');
    }
    this.status = TransferStatus.IN_TRANSIT;
    this.updatedAt = new Date();
  }

  receive(actorId: string): void {
    if (this.status !== TransferStatus.IN_TRANSIT) {
      throw new Error('Transfer must be in transit to be received.');
    }
    this.status = TransferStatus.RECEIVED;
    this.receivedBy = actorId;
    this.receivedAt = new Date();
    this.updatedAt = new Date();
  }

  complete(actorId: string): void {
    if (this.status !== TransferStatus.RECEIVED) {
      throw new Error('Transfer must be received before completing.');
    }
    this.status = TransferStatus.COMPLETED;
    this.completedBy = actorId;
    this.completedAt = new Date();
    this.updatedAt = new Date();
  }

  cancel(actorId: string): void {
    if (this.status === TransferStatus.COMPLETED || this.status === TransferStatus.RECEIVED) {
      throw new Error('Cannot cancel a received or completed transfer.');
    }
    this.status = TransferStatus.CANCELLED;
    this.cancelledBy = actorId;
    this.cancelledAt = new Date();
    this.updatedAt = new Date();
  }
}
