import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { CreateInventoryDto } from '../dtos/inventory-application.dtos';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryFactory } from '../../domain/factories/inventory.factory';
import { DuplicateInventoryException } from '../exceptions/inventory-application.exceptions';
import { InventoryMapper } from '../mappers/inventory.mapper';
import { MovementId } from '../../domain/value-objects/movement-id.vo';
import { MovementType } from '../../domain/enums/movement-type.enum';
import { InventoryReferenceType } from '../../domain/enums/inventory-reference-type.enum';
import * as crypto from 'crypto';

export class CreateInventoryUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, dto: CreateInventoryDto & { initialStock?: number, movementId?: string, sequenceNumber?: bigint }): Promise<InventoryResult> {
    const existing = await this.repository.findByWarehouseAndVariant(dto.tenantId, dto.warehouseId, dto.variantId);
    if (existing) {
      throw new DuplicateInventoryException(dto.variantId, dto.warehouseId);
    }

    const inventory = InventoryFactory.createNew(
      id,
      dto.tenantId,
      dto.variantId,
      dto.warehouseId,
    );

    if (dto.initialStock && dto.initialStock > 0) {
        const mId = dto.movementId || crypto.randomUUID();
        const seq = dto.sequenceNumber ?? BigInt(Date.now());

        inventory.recordMovement(
            MovementId.create(mId),
            seq,
            MovementType.INITIAL,
            dto.initialStock,
            InventoryReferenceType.SYSTEM,
            null,
            'Initial Stock',
            null,
        );
    }

    await this.repository.save(inventory);
    
    return InventoryMapper.toResult(inventory);
  }
}
