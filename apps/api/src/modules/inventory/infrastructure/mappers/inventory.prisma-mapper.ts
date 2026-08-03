import { Inventory } from '../../domain/inventory.aggregate';
import { InventoryId } from '../../domain/value-objects/inventory-id.vo';
import { WarehouseId } from '../../domain/value-objects/warehouse-id.vo';
import { StockQuantity } from '../../domain/value-objects/stock-quantity.vo';
import { InventoryStatus } from '../../domain/enums/inventory-status.enum';
import { InventoryReservation } from '../../domain/entities/inventory-reservation.entity';
import { InventoryMovement } from '../../domain/entities/inventory-movement.entity';
import { ReservationId } from '../../domain/value-objects/reservation-id.vo';
import { MovementId } from '../../domain/value-objects/movement-id.vo';
import { MovementType } from '../../domain/enums/movement-type.enum';
import { InventoryReferenceType } from '../../domain/enums/inventory-reference-type.enum';
import { ReservationStatus } from '../../domain/enums/reservation-status.enum';
import { CurrencyCode } from '../../domain/enums/currency-code.enum';

export class InventoryPrismaMapper {
  static toDomain(raw: any): Inventory {
    const reservations = (raw.reservations || []).map((r: any) =>
      InventoryReservation.reconstruct(
        ReservationId.create(r.id),
        r.tenantId,
        InventoryId.create(r.inventoryId),
        StockQuantity.create(r.quantity),
        r.status as ReservationStatus,
        r.referenceType as InventoryReferenceType,
        r.referenceId,
        r.expiresAt,
        r.createdBy,
        r.createdAt,
        r.updatedAt
      )
    );

    const movements = (raw.movements || []).map((m: any) =>
      InventoryMovement.reconstruct(
        MovementId.create(m.id),
        m.tenantId,
        m.sequenceNumber,
        WarehouseId.create(m.warehouseId),
        InventoryId.create(m.inventoryId),
        m.variantId,
        m.type as MovementType,
        StockQuantity.create(m.quantity),
        StockQuantity.create(m.quantityBefore),
        StockQuantity.create(m.quantityAfter),
        m.referenceType as InventoryReferenceType,
        m.referenceId,
        m.reason,
        m.unitCost ? Number(m.unitCost) : null,
        m.currency as CurrencyCode,
        m.notes,
        m.metadata,
        m.actorId,
        m.timestamp
      )
    );

    const inventory = Inventory.reconstruct(
      InventoryId.create(raw.id),
      raw.tenantId,
      WarehouseId.create(raw.warehouseId),
      raw.productVariantId,
      raw.onHand,
      raw.reserved,
      raw.available,
      raw.incoming,
      raw.allocated,
      raw.damaged,
      raw.returned,
      raw.transit,
      raw.minStockLevel,
      raw.reorderPoint,
      raw.maxStockLevel,
      raw.status as InventoryStatus,
      raw.version,
      raw.lastMovementAt,
      raw.lastCountAt,
      reservations,
      movements,
      raw.createdAt,
      raw.updatedAt
    );

    return inventory;
  }
}
