import { Inventory } from '../inventory.aggregate';
import { InventoryId } from '../value-objects/inventory-id.vo';
import { WarehouseId } from '../value-objects/warehouse-id.vo';
import { StockQuantity } from '../value-objects/stock-quantity.vo';

export class InventoryFactory {
  static createNew(
    id: string,
    variantId: string,
    warehouseId: string,
    initialStock: number = 0,
  ): Inventory {
    return Inventory.create(
      InventoryId.create(id),
      variantId,
      WarehouseId.create(warehouseId),
      StockQuantity.create(initialStock),
    );
  }
}
