
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { CustomerCreatedEvent, CustomerUpdatedEvent } from './events/customer.events';
import { OrderCompletedEvent } from '../orders/events/order.events';
import { OrderStatus, Prisma } from '@prisma/client';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  async createCustomer(tenantId: string, data: CreateCustomerDto) {
    const existing = await this.prisma.customer.findUnique({
      where: { tenantId_phonePrimary: { tenantId, phonePrimary: data.phonePrimary } }
    });
    if (existing) {
      throw new ConflictException('Customer with this primary phone already exists');
    }

    const customer = await this.prisma.customer.create({
      data: {
        tenantId,
        ...data,
        tags: data.tags as any || Prisma.JsonNull,
      }
    });

    this.eventEmitter.emit(
      'customer.created',
      new CustomerCreatedEvent(tenantId, customer.id, customer)
    );

    return customer;
  }

  async getCustomer(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { 
        addresses: { include: { wilaya: true } },
        orders: { take: 10, orderBy: { createdAt: 'desc' } }
      }
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async findByPhone(tenantId: string, phone: string) {
    return this.prisma.customer.findUnique({
      where: { tenantId_phonePrimary: { tenantId, phonePrimary: phone } }
    });
  }

  async updateCustomer(tenantId: string, id: string, data: UpdateCustomerDto) {
    const customer = await this.getCustomer(tenantId, id);
    
    if (data.phonePrimary && data.phonePrimary !== customer.phonePrimary) {
      const existing = await this.findByPhone(tenantId, data.phonePrimary);
      if (existing) throw new ConflictException('Phone already in use by another customer');
    }

    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        ...data,
        tags: data.tags !== undefined ? data.tags as any : undefined
      }
    });

    this.eventEmitter.emit(
      'customer.updated',
      new CustomerUpdatedEvent(tenantId, id, updated)
    );

    return updated;
  }

  async softDeleteCustomer(tenantId: string, id: string) {
    await this.getCustomer(tenantId, id); // Ensure exists
    await this.prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    return { success: true };
  }

  async listCustomers(tenantId: string, query: ListCustomersDto) {
    const { search, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      deletedAt: null,
      ...(search && {
        OR: [
          { phonePrimary: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ]
      })
    };

    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({ 
        where, 
        skip, 
        take: limit, 
        orderBy: { createdAt: 'desc' },
        include: { addresses: { include: { wilaya: true } } }
      }),
      this.prisma.customer.count({ where })
    ]);

    return { items, meta: { total, page, limit } };
  }

  async attachOrder(tenantId: string, customerId: string, orderId: string) {
    return this.prisma.order.updateMany({
      where: { id: orderId, tenantId },
      data: { customerId }
    });
  }

  @OnEvent('order.completed')
  async handleOrderCompleted(event: OrderCompletedEvent) {
    const order = await this.prisma.order.findUnique({
      where: { id: event.orderId },
      select: { customerId: true, tenantId: true }
    });

    if (order?.customerId) {
      await this.recalculateStats(order.tenantId, order.customerId);
    }
  }

  async recalculateStats(tenantId: string, customerId: string) {
    // Get all non-draft orders
    const orders = await this.prisma.order.findMany({
      where: { customerId, tenantId, deletedAt: null, status: { not: OrderStatus.DRAFT } },
      select: { status: true, total: true, confirmedAt: true }
    });

    const orderCount = orders.length;
    let successfulOrders = 0;
    let returnedOrders = 0;
    let cancelledOrders = 0;
    let totalSpent = new Prisma.Decimal(0);
    let lastOrderAt: Date | null = null;

    for (const order of orders) {
      if (order.status === OrderStatus.COMPLETED) {
        successfulOrders++;
        totalSpent = totalSpent.add(order.total);
      } else if (order.status === OrderStatus.RETURNED) {
        returnedOrders++;
      } else if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.FAILED) {
        cancelledOrders++;
      }
      
      if (order.confirmedAt) {
        if (!lastOrderAt || order.confirmedAt > lastOrderAt) {
          lastOrderAt = order.confirmedAt;
        }
      }
    }

    const deliveryRate = successfulOrders + returnedOrders > 0
      ? new Prisma.Decimal((successfulOrders / (successfulOrders + returnedOrders)) * 100)
      : new Prisma.Decimal(0);

    await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        orderCount,
        successfulOrders,
        returnedOrders,
        cancelledOrders,
        totalSpent,
        deliveryRate,
        lastOrderAt
      }
    });
  }
}
