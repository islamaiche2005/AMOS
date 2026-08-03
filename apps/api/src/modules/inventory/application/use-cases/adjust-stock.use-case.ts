import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { AdjustStockDto } from '../dtos/inventory-application.dtos';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';
import { MovementId } from '../../domain/value-objects/movement-id.vo';
import * as crypto from 'crypto';

export class AdjustStockUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, dto: AdjustStockDto): Promise<InventoryResult> {
    const inventory = await this.repository.findById(id);
    if (!inventory) {
      throw new InventoryNotFoundException(id);
    }

    const mId = dto.movementId || crypto.randomUUID();
    const seq = dto.sequenceNumber ?? BigInt(Date.now());

    inventory.recordMovement(
      MovementId.create(mId),
      seq,
      dto.type,
      dto.quantityChange,
      dto.referenceType,
      dto.referenceId || null,
      dto.reason || null,
      dto.actorId || null,
    );

    await this.repository.save(inventory);

    return InventoryMapper.toResult(inventory);
  }
}
