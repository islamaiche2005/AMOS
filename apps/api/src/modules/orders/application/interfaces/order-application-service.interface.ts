import { Order } from '../../domain/entities/order.entity';
import { CreateOrderDto } from '../dto/create-order.dto';

export interface OrderApplicationService {
  getOrders(): Promise<Order[]>;
  getOrderById(id: string): Promise<Order | null>;
  createOrder(id: string, dto: CreateOrderDto): Promise<Order>;
  confirmOrder(id: string, actor: string, reason?: string): Promise<Order>;
  cancelOrder(id: string, actor: string, reason?: string): Promise<Order>;
  markProcessing(id: string, actor: string, reason?: string): Promise<Order>;
  markReadyForShipment(id: string, actor: string, reason?: string): Promise<Order>;
  markShipped(id: string, actor: string, reason?: string): Promise<Order>;
  markDelivered(id: string, actor: string, reason?: string): Promise<Order>;
  requestReturn(id: string, actor: string, reason?: string): Promise<Order>;
  completeReturn(id: string, actor: string, reason?: string): Promise<Order>;
}
