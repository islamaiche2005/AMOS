import { Inventory } from '../../domain/inventory.aggregate';
import { InventoryId } from '../../domain/value-objects/inventory-id.vo';
import { WarehouseId } from '../../domain/value-objects/warehouse-id.vo';
import { StockQuantity } from '../../domain/value-objects/stock-quantity.vo';
import { InventoryStatus } from '../../domain/enums/inventory-status.enum';
import { InventoryReservation } from '../../domain/entities/inventory-reservation.entity';
import { InventoryAdjustment } from '../../domain/entities/inventory-adjustment.entity';
import { StockMovement } from '../../domain/entities/stock-movement.entity';
import { ReservationId } from '../../domain/value-objects/reservation-id.vo';
import { AdjustmentReason } from '../../domain/enums/adjustment-reason.enum';
import { MovementType } from '../../domain/enums/movement-type.enum';

export class InventoryPrismaMapper {
  static toDomain(raw: any): Inventory {
    const reservations = (raw.reservations || []).map((r: any) =>
      new (InventoryReservation as any)(
        ReservationId.create(r.id),
        StockQuantity.create(r.quantity),
        r.referenceId,
        r.isCommitted,
        r.expiresAt,
        r.createdAt,
        r.updatedAt
      )
    );

    const adjustments = (raw.adjustments || []).map((a: any) =>
      new (InventoryAdjustment as any)(
        a.id,
        a.reason as AdjustmentReason,
        a.quantityChange,
        a.note,
        a.createdAt,
        a.updatedAt
      )
    );

    const movements = (raw.stockMovements || []).map((m: any) =>
      new (StockMovement as any)(
        m.id,
        m.type as MovementType,
        StockQuantity.create(m.quantity),
        m.referenceId,
        m.createdAt
      )
    );

    const inventory = new (Inventory as any)(
      InventoryId.create(raw.id),
      raw.productVariantId,
      WarehouseId.create(raw.warehouseId),
      StockQuantity.create(raw.physicalStock),
      raw.status as InventoryStatus,
      reservations,
      adjustments,
      movements,
      raw.createdAt,
      raw.updatedAt
    );

    return inventory;
  }
}
