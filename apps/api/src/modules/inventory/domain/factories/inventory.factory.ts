import { Inventory } from '../inventory.aggregate';
import { InventoryId } from '../value-objects/inventory-id.vo';
import { WarehouseId } from '../value-objects/warehouse-id.vo';

export class InventoryFactory {
  static createNew(
    id: string,
    tenantId: string,
    variantId: string,
    warehouseId: string,
  ): Inventory {
    return Inventory.create(
      InventoryId.create(id),
      tenantId,
      WarehouseId.create(warehouseId),
      variantId,
    );
  }
}
