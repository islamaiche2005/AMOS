import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class GetInventoryUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string): Promise<InventoryResult> {
    const inventory = await this.repository.findById(id);
    if (!inventory) {
      throw new InventoryNotFoundException(id);
    }

    return InventoryMapper.toResult(inventory);
  }
}
