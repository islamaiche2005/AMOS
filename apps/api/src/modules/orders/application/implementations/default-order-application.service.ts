import { Order } from '../../domain/entities/order.entity';
import { OrderLifecycleState } from '../../lifecycle/enums/order-lifecycle-state.enum';
import { CreateOrderDto } from '../dto/create-order.dto';
import { OrderApplicationService } from '../interfaces/order-application-service.interface';
import { CreateOrderUseCase } from '../usecases/create-order.usecase';
import { OrderTransitionUseCase } from '../usecases/order-transition.usecase';

import { OrderRepository } from '../../domain/repositories/order-repository.interface';
import { Inject } from '@nestjs/common';

/**
 * DefaultOrderApplicationService
 *
 * Coordinates use cases by delegating command execution to specific Command/Use Case handlers.
 * This service does not directly orchestrate the Domain Services.
 */
export class DefaultOrderApplicationService implements OrderApplicationService {
  constructor(
    @Inject('OrderRepository')
    private readonly orderRepository: OrderRepository,
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly transitionUseCase: OrderTransitionUseCase,
  ) {}

  public async getOrders(): Promise<Order[]> {
    return this.orderRepository.findAll();
  }

  public async getOrderById(id: string): Promise<Order | null> {
    return this.orderRepository.findById(id);
  }

  public async createOrder(id: string, dto: CreateOrderDto): Promise<Order> {
    return this.createOrderUseCase.execute(id, dto);
  }

  public async confirmOrder(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.CONFIRMED, actor, reason || 'Order confirmed');
  }

  public async cancelOrder(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.CANCELLED, actor, reason || 'Order cancelled');
  }

  public async markProcessing(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.PROCESSING, actor, reason || 'Order processing started');
  }

  public async markReadyForShipment(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.READY_FOR_SHIPMENT, actor, reason || 'Order ready for shipment');
  }

  public async markShipped(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.SHIPPED, actor, reason || 'Order shipped');
  }

  public async markDelivered(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.DELIVERED, actor, reason || 'Order delivered');
  }

  public async requestReturn(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.RETURN_REQUESTED, actor, reason || 'Order return requested');
  }

  public async completeReturn(id: string, actor: string, reason?: string): Promise<Order> {
    return this.transitionUseCase.execute(id, OrderLifecycleState.RETURNED, actor, reason || 'Order return completed');
  }
}
