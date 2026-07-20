import { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { InventoryResult } from '../results/inventory-application.results';
import { InventoryNotFoundException } from '../exceptions/inventory-application.exceptions';
import { ReservationId } from '../../domain/value-objects/reservation-id.vo';
import { InventoryMapper } from '../mappers/inventory.mapper';

export class ReleaseReservationUseCase {
  constructor(private readonly repository: InventoryRepository) {}

  async execute(id: string, reservationId: string): Promise<InventoryResult> {
    const inventory = await this.repository.findById(id);
    if (!inventory) {
      throw new InventoryNotFoundException(id);
    }

    inventory.releaseReservation(ReservationId.create(reservationId));

    // TODO: Emit Event - e.g. ReservationReleasedEvent

    await this.repository.save(inventory);

    return InventoryMapper.toResult(inventory);
  }
}
