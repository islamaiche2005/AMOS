import { InventoryRepository } from '../domain/interfaces/inventory.repository.interface';
import { Inventory } from '../domain/inventory.aggregate';

// TODO: Replace with PrismaInventoryRepository during the persistence phase
export class InMemoryInventoryRepository implements InventoryRepository {
  private readonly inventories: Map<string, Inventory> = new Map();

  async findById(id: string): Promise<Inventory | null> {
    return this.inventories.get(id) || null;
  }

  async findByVariantId(variantId: string): Promise<Inventory[]> {
    return Array.from(this.inventories.values()).filter(
      (inv) => inv.getVariantId() === variantId
    );
  }

  async findByWarehouseAndVariant(tenantId: string, warehouseId: string, variantId: string): Promise<Inventory | null> {
    const found = Array.from(this.inventories.values()).find(
      (inv) => inv.getTenantId() === tenantId && inv.getWarehouseId().getValue() === warehouseId && inv.getVariantId() === variantId
    );
    return found || null;
  }

  async save(inventory: Inventory): Promise<void> {
    this.inventories.set(inventory.getId().getValue(), inventory);
  }

  async delete(id: string): Promise<void> {
    this.inventories.delete(id);
  }
}
