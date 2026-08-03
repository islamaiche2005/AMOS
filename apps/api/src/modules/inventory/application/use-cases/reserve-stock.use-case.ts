import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { ReserveStockDto } from '../dtos/inventory-application.dtos';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { ReservationId } from '../../domain/value-objects/reservation-id.vo';
import { MovementId } from '../../domain/value-objects/movement-id.vo';
import { StockQuantity } from '../../domain/value-objects/stock-quantity.vo';
import { InventoryMapper } from '../mappers/inventory.mapper';
import * as crypto from 'crypto';

export class ReserveStockUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, reservationId: string, dto: ReserveStockDto): Promise<InventoryResult> {
    const inventory = await this.repository.findById(id);
    if (!inventory) {
      throw new InventoryNotFoundException(id);
    }

    const mId = dto.movementId || crypto.randomUUID();
    const seq = dto.sequenceNumber ?? BigInt(Date.now());

    inventory.reserve(
      ReservationId.create(reservationId),
      MovementId.create(mId),
      seq,
      StockQuantity.create(dto.quantity),
      dto.referenceType,
      dto.referenceId,
      dto.expiresAt || null,
      dto.actorId || null,
    );

    await this.repository.save(inventory);

    return InventoryMapper.toResult(inventory);
  }
}
