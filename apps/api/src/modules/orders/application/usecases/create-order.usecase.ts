import { Injectable, Inject } from '@nestjs/common';
import { Order } from '../../domain/entities/order.entity';
import { OrderFactory } from '../../domain/factories/order.factory';
import { OrderRepository } from '../../domain/repositories/order-repository.interface';
import { OrderLifecycleService } from '../../lifecycle/interfaces/order-lifecycle-service.interface';
import { OrderLifecycleState } from '../../lifecycle/enums/order-lifecycle-state.enum';
import { OrderTransition } from '../../lifecycle/models/order-transition.model';
import { CreateOrderDto } from '../dto/create-order.dto';

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject('OrderRepository') private readonly repository: OrderRepository,
    private readonly factory: OrderFactory,
    @Inject('OrderLifecycleService') private readonly lifecycleService: OrderLifecycleService,
  ) {}

  public async execute(id: string, dto: CreateOrderDto): Promise<Order> {
    const order = this.factory.create(id, dto);

    const transition: OrderTransition = {
      fromState: null,
      toState: OrderLifecycleState.DRAFT,
      reason: 'Order created',
      actor: 'SYSTEM',
      timestamp: new Date(),
    };

    const timelineEvent = this.lifecycleService.applyTransition(id, transition);

    await this.repository.save(order);
    await this.repository.saveTimelineEvent(timelineEvent);

    return order;
  }
}
