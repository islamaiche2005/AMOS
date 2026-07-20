import { Order } from '../entities/order.entity';
import { OrderTimelineEvent } from '../models/order-timeline-event.model';

export interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
  saveTimelineEvent(event: OrderTimelineEvent): Promise<void>;
}
