import { AdjustmentReason } from '../enums/adjustment-reason.enum';

export class InventoryAdjustment {
  private constructor(
    private readonly id: string,
    private readonly reason: AdjustmentReason,
    private readonly quantityChange: number, // can be negative or positive
    private readonly note?: string,
    private readonly createdAt: Date = new Date(),
    private readonly updatedAt: Date = new Date(),
  ) {}

  static create(
    id: string,
    reason: AdjustmentReason,
    quantityChange: number,
    note?: string,
  ): InventoryAdjustment {
    return new InventoryAdjustment(id, reason, quantityChange, note, new Date(), new Date());
  }

  getId(): string {
    return this.id;
  }

  getReason(): AdjustmentReason {
    return this.reason;
  }

  getQuantityChange(): number {
    return this.quantityChange;
  }

  getNote(): string | undefined {
    return this.note;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getUpdatedAt(): Date {
    return this.updatedAt;
  }
}
