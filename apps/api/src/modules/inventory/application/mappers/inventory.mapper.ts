import { Inventory } from '../../domain/inventory.aggregate';
import { InventoryResult, StockAvailabilityResult } from '../results/inventory-application.results';

export class InventoryMapper {
  static toResult(inventory: Inventory): InventoryResult {
    const reservedStock = inventory.getReservations()
      .filter(r => !r.getIsCommitted())
      .reduce((sum, r) => sum + r.getQuantity().getValue(), 0);

    return {
      id: inventory.getId().getValue(),
      variantId: inventory.getVariantId(),
      warehouseId: inventory.getWarehouseId().getValue(),
      physicalStock: inventory.getPhysicalStock().getValue(),
      availableStock: inventory.getAvailableStock().getValue(),
      reservedStock,
      status: inventory.getStatus(),
      createdAt: inventory.getCreatedAt(),
      updatedAt: inventory.getUpdatedAt(),
    };
  }

  static toAvailabilityResult(inventory: Inventory, requestedQuantity: number): StockAvailabilityResult {
    const available = inventory.getAvailableStock().getValue();
    return {
      variantId: inventory.getVariantId(),
      warehouseId: inventory.getWarehouseId().getValue(),
      availableStock: available,
      status: inventory.getStatus(),
      isAvailable: available >= requestedQuantity,
    };
  }
}
