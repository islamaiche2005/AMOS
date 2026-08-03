import { MovementId } from '../value-objects/movement-id.vo';
import { InventoryId } from '../value-objects/inventory-id.vo';
import { WarehouseId } from '../value-objects/warehouse-id.vo';
import { StockQuantity } from '../value-objects/stock-quantity.vo';
import { MovementType } from '../enums/movement-type.enum';
import { InventoryReferenceType } from '../enums/inventory-reference-type.enum';
import { CurrencyCode } from '../enums/currency-code.enum';

export class InventoryMovement {
  private constructor(
    private readonly id: MovementId,
    private readonly tenantId: string,
    private readonly sequenceNumber: bigint,
    private readonly warehouseId: WarehouseId,
    private readonly inventoryId: InventoryId,
    private readonly variantId: string,
    private readonly type: MovementType,
    private readonly quantity: StockQuantity,
    private readonly quantityBefore: StockQuantity,
    private readonly quantityAfter: StockQuantity,
    private readonly referenceType: InventoryReferenceType,
    private readonly referenceId: string | null,
    private readonly reason: string | null,
    private readonly unitCost: number | null,
    private readonly currency: CurrencyCode | null,
    private readonly notes: string | null,
    private readonly metadata: Record<string, any> | null,
    private readonly actorId: string | null,
    private readonly timestamp: Date,
  ) {}

  static reconstruct(
    id: MovementId,
    tenantId: string,
    sequenceNumber: bigint,
    warehouseId: WarehouseId,
    inventoryId: InventoryId,
    variantId: string,
    type: MovementType,
    quantity: StockQuantity,
    quantityBefore: StockQuantity,
    quantityAfter: StockQuantity,
    referenceType: InventoryReferenceType,
    referenceId: string | null,
    reason: string | null,
    unitCost: number | null,
    currency: CurrencyCode | null,
    notes: string | null,
    metadata: Record<string, any> | null,
    actorId: string | null,
    timestamp: Date,
  ): InventoryMovement {
    return new InventoryMovement(
      id, tenantId, sequenceNumber, warehouseId, inventoryId, variantId, type, 
      quantity, quantityBefore, quantityAfter, referenceType, referenceId, 
      reason, unitCost, currency, notes, metadata, actorId, timestamp
    );
  }

  // Record a new movement (will be used by Inventory aggregate)
  static record(
    id: MovementId,
    tenantId: string,
    sequenceNumber: bigint,
    warehouseId: WarehouseId,
    inventoryId: InventoryId,
    variantId: string,
    type: MovementType,
    quantity: StockQuantity,
    quantityBefore: StockQuantity,
    quantityAfter: StockQuantity,
    referenceType: InventoryReferenceType,
    referenceId: string | null = null,
    reason: string | null = null,
    actorId: string | null = null,
    unitCost: number | null = null,
    currency: CurrencyCode | null = null,
    notes: string | null = null,
    metadata: Record<string, any> | null = null,
  ): InventoryMovement {
    return new InventoryMovement(
      id, tenantId, sequenceNumber, warehouseId, inventoryId, variantId, type, 
      quantity, quantityBefore, quantityAfter, referenceType, referenceId, 
      reason, unitCost, currency, notes, metadata, actorId, new Date()
    );
  }

  getId(): MovementId { return this.id; }
  getTenantId(): string { return this.tenantId; }
  getSequenceNumber(): bigint { return this.sequenceNumber; }
  getWarehouseId(): WarehouseId { return this.warehouseId; }
  getInventoryId(): InventoryId { return this.inventoryId; }
  getVariantId(): string { return this.variantId; }
  getType(): MovementType { return this.type; }
  getQuantity(): StockQuantity { return this.quantity; }
  getQuantityBefore(): StockQuantity { return this.quantityBefore; }
  getQuantityAfter(): StockQuantity { return this.quantityAfter; }
  getReferenceType(): InventoryReferenceType { return this.referenceType; }
  getReferenceId(): string | null { return this.referenceId; }
  getReason(): string | null { return this.reason; }
  getUnitCost(): number | null { return this.unitCost; }
  getCurrency(): CurrencyCode | null { return this.currency; }
  getNotes(): string | null { return this.notes; }
  getMetadata(): Record<string, any> | null { return this.metadata ? { ...this.metadata } : null; }
  getActorId(): string | null { return this.actorId; }
  getTimestamp(): Date { return this.timestamp; }
}
