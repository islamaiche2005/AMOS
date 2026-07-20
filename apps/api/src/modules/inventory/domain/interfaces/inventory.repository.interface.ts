import { Inventory } from '../inventory.aggregate';

export interface InventoryRepository {
  findById(id: string): Promise<Inventory | null>;
  findByVariantId(variantId: string): Promise<Inventory[]>;
  findByVariantAndWarehouse(variantId: string, warehouseId: string): Promise<Inventory | null>;
  save(inventory: Inventory): Promise<void>;
  delete(id: string): Promise<void>;
}
