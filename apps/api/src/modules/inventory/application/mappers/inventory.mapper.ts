import { Inventory } from '../../domain/inventory.aggregate';
import { InventoryResult, StockAvailabilityResult } from '../results/inventory-application.results';

export class InventoryMapper {
  static toResult(inventory: Inventory): InventoryResult {
    return {
      id: inventory.getId().getValue(),
      tenantId: inventory.getTenantId(),
      variantId: inventory.getVariantId(),
      warehouseId: inventory.getWarehouseId().getValue(),
      onHand: inventory.getOnHand(),
      available: inventory.getAvailable(),
      reserved: inventory.getReserved(),
      status: inventory.getStatus(),
      version: inventory.getVersion(),
    };
  }

  static toAvailabilityResult(inventory: Inventory, requestedQuantity: number): StockAvailabilityResult {
    const available = inventory.getAvailable();
    return {
      variantId: inventory.getVariantId(),
      warehouseId: inventory.getWarehouseId().getValue(),
      available,
      status: inventory.getStatus(),
      isAvailable: available >= requestedQuantity,
    };
  }
}
