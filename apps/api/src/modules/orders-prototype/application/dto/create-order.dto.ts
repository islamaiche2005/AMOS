import { OrderAddress } from '../../domain/entities/order.entity';
import { OrderSource } from '../../domain/enums/order-source.enum';
import { OrderPriority } from '../../domain/enums/order-priority.enum';
import { CreateOrderItemInput } from '../../domain/factories/order.factory';

export interface CreateOrderDto {
  readonly tenantId: string;
  readonly customerId: string;
  readonly deliveryAddress: OrderAddress;
  readonly billingAddress?: OrderAddress;
  readonly items: CreateOrderItemInput[];
  readonly source: OrderSource;
  readonly priority?: OrderPriority;
  readonly externalReference?: string;
  readonly notes?: string;
  readonly tags?: string[];
  readonly metadata?: Record<string, unknown>;
}
