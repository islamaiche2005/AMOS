
import { Module } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CustomersListener } from './customers.listener';
import { PrismaModule } from '../../prisma/prisma.module';
import { AlgeriaCommercePackModule } from '../algeria-commerce-pack/algeria-commerce-pack.module';
import { CustomerOperationsController } from './customer-operations.controller';
import { CustomerOperationsService } from './customer-operations.service';

@Module({
  imports: [PrismaModule, AlgeriaCommercePackModule],
  // Tenant-wide raw CRUD routes are intentionally not registered. Customer
  // operations must enter through the explicit store-scoped controller below.
  controllers: [CustomerOperationsController],
  providers: [CustomersService, CustomersListener, CustomerOperationsService],
  exports: [CustomersService],
})
export class CustomersModule {}
