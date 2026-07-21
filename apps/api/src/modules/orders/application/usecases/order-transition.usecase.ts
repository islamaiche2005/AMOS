import { Injectable, Inject } from '@nestjs/common';
import { Order } from '../../domain/entities/order.entity';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import { OrderRepository } from '../../domain/repositories/order-repository.interface';
import { OrderLifecycleService } from '../../lifecycle/interfaces/order-lifecycle-service.interface';
import { OrderLifecycleState } from '../../lifecycle/enums/order-lifecycle-state.enum';
import { OrderTransition } from '../../lifecycle/models/order-transition.model';
import { OrderNotFoundAppException } from '../exceptions/order-application.exceptions';

@Injectable()
export class OrderTransitionUseCase {
  constructor(
    @Inject('OrderRepository') private readonly repository: OrderRepository,
    @Inject('OrderLifecycleService') private readonly lifecycleService: OrderLifecycleService,
  ) {}

  public async execute(
    id: string,
    targetState: OrderLifecycleState,
    actor: string,
    reason: string,
  ): Promise<Order> {
    const order = await this.repository.findById(id);
    if (!order) {
      throw new OrderNotFoundAppException(id);
    }

    const currentLifecycleState = order.status as unknown as OrderLifecycleState;

    const transition: OrderTransition = {
      fromState: currentLifecycleState,
      toState: targetState,
      reason,
      actor,
      timestamp: new Date(),
    };

    const timelineEvent = this.lifecycleService.applyTransition(id, transition);

    const updatedOrder: Order = {
      ...order,
      status: targetState as unknown as OrderStatus,
      updatedAt: new Date(),
    };

    await this.repository.save(updatedOrder);
    await this.repository.saveTimelineEvent(timelineEvent);

    return updatedOrder;
  }
}
