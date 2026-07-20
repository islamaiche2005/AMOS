import { MovementType } from '../enums/movement-type.enum';
import { StockQuantity } from '../value-objects/stock-quantity.vo';

export class StockMovement {
  private constructor(
    private readonly id: string,
    private readonly type: MovementType,
    private readonly quantity: StockQuantity,
    private readonly referenceId?: string, // e.g. ReservationId, OrderId, or AdjustmentId
    private readonly createdAt: Date = new Date(),
  ) {}

  static record(
    id: string,
    type: MovementType,
    quantity: StockQuantity,
    referenceId?: string,
  ): StockMovement {
    return new StockMovement(id, type, quantity, referenceId, new Date());
  }

  getId(): string {
    return this.id;
  }

  getType(): MovementType {
    return this.type;
  }

  getQuantity(): StockQuantity {
    return this.quantity;
  }

  getReferenceId(): string | undefined {
    return this.referenceId;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }
}
