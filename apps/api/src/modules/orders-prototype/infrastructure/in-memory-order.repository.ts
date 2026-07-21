import { Order } from '../domain/entities/order.entity';
import { OrderTimelineEvent } from '../domain/models/order-timeline-event.model';
import { OrderRepository } from '../domain/repositories/order-repository.interface';

export class InMemoryOrderRepository implements OrderRepository {
  private orders: Map<string, Order> = new Map();
  private timelineEvents: OrderTimelineEvent[] = [];

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) || null;
  }

  async findAll(): Promise<Order[]> {
    return Array.from(this.orders.values());
  }

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, order);
  }

  async saveTimelineEvent(event: OrderTimelineEvent): Promise<void> {
    this.timelineEvents.push(event);
  }
}
