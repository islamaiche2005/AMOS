import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrderFactory } from './domain/factories/order.factory';
import { DefaultOrderLifecycleService } from './lifecycle/implementations/default-order-lifecycle.service';
import { CreateOrderUseCase } from './application/usecases/create-order.usecase';
import { OrderTransitionUseCase } from './application/usecases/order-transition.usecase';
import { DefaultOrderApplicationService } from './application/implementations/default-order-application.service';

import { InMemoryOrderRepository } from './infrastructure/in-memory-order.repository';
import { OrdersService } from './orders.service';

const OrderRepositoryProvider = {
  provide: 'OrderRepository',
  useClass: InMemoryOrderRepository,
};

@Module({
  controllers: [OrdersController],
  providers: [
    OrderRepositoryProvider,
    OrderFactory,
    {
      provide: 'OrderLifecycleService',
      useClass: DefaultOrderLifecycleService,
    },
    CreateOrderUseCase,
    OrderTransitionUseCase,
    {
      provide: 'OrderApplicationService',
      useClass: DefaultOrderApplicationService,
    },
    OrdersService,
  ],
  exports: ['OrderApplicationService'],
})
export class OrdersModule {}
