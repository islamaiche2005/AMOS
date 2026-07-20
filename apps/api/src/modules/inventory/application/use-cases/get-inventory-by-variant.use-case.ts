import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class GetInventoryByVariantUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(variantId: string): Promise<InventoryResult[]> {
    const inventories = await this.repository.findByVariantId(variantId);
    return inventories.map(inv => InventoryMapper.toResult(inv));
  }
}
