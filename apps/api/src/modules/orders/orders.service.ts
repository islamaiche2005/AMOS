
import { Injectable, NotFoundException, BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { TransitionOrderDto } from './dto/transition-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { OrderStatus, PaymentStatus, Prisma, DeliveryType, AuditAction } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PaymentStatusChangedEvent } from '../payments/events/payment.events';
import {
  OrderCreatedEvent,
  OrderConfirmedEvent,
  OrderPackedEvent,
  OrderShippedEvent,
  OrderDeliveredEvent,
  OrderCancelledEvent,
  OrderReturnedEvent,
  OrderCompletedEvent
} from './events/order.events';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  private normalizePhone(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('00213')) {
      cleaned = '213' + cleaned.slice(5);
    } else if (cleaned.startsWith('0')) {
      cleaned = '213' + cleaned.slice(1);
    } else if (!cleaned.startsWith('213')) {
       throw new BadRequestException('Invalid phone number format');
    }
    const finalPhone = '+' + cleaned;
    if (!/^\+213[567]\d{8}$/.test(finalPhone)) {
      throw new BadRequestException('Invalid Algerian phone number format');
    }
    return finalPhone;
  }

  async create(tenantId: string, storeId: string, dto: CreateOrderDto, membershipId: string) {
    if (dto.items.length === 0) throw new BadRequestException('Order must have items');

    const customerPhoneRaw = dto.customerPhone;
    const customerPhone = this.normalizePhone(dto.customerPhone);
    let customerPhone2 = dto.customerPhone2;
    if (customerPhone2) customerPhone2 = this.normalizePhone(customerPhone2);

    const discount = new Decimal(dto.discount || 0);
    
    // Default rate check logic bypassed if wilayaId is missing or rate is null
    let deliveryPrice = new Decimal(0);
    if (dto.storeShippingProviderId && dto.wilayaId) {
        const rate = await this.prisma.shippingRate.findUnique({
          where: {
            storeShippingProviderId_wilayaId: {
              storeShippingProviderId: dto.storeShippingProviderId,
              wilayaId: dto.wilayaId,
            }
          }
        });

        if (!rate) {
          throw new BadRequestException('Shipping rate not configured for the selected wilaya and provider.');
        }

        if (dto.deliveryType === DeliveryType.HOME && !rate.homeDeliveryEnabled) {
          throw new BadRequestException('Home delivery is not enabled for this rate.');
        }
        if (dto.deliveryType === DeliveryType.OFFICE && !rate.officeDeliveryEnabled) {
          throw new BadRequestException('Office delivery is not enabled for this rate.');
        }

        deliveryPrice = dto.deliveryType === DeliveryType.HOME ? rate.homeDeliveryPrice : rate.officeDeliveryPrice;
    }

    const productIds = dto.items.map(i => i.productId);
    const variantIds = dto.items.filter(i => i.productVariantId).map(i => i.productVariantId as string);

    const products = await this.prisma.product.findMany({
      where: { 
        id: { in: productIds }, 
        tenantId, 
        storeId,
        deletedAt: null,
        visibility: 'PUBLIC'
      },
      include: { 
        variants: { 
          where: { 
            id: { in: variantIds },
            isActive: true
          } 
        } 
      }
    });

    if (products.length !== new Set(productIds).size) {
      throw new NotFoundException('One or more products not found in this store');
    }

    const orderItemsData: Prisma.OrderItemCreateManyOrderInput[] = [];
    let subtotal = new Decimal(0);
    let totalCost = new Decimal(0);

    for (const item of dto.items) {
      if (item.quantity <= 0) throw new BadRequestException('Quantity must be greater than zero');
      const product = products.find(p => p.id === item.productId);
      if (!product) throw new NotFoundException(`Product ${item.productId} not found`);

      let unitPrice = new Decimal((product as unknown as Record<string, any>).variants[0]?.price || 0);
      let unitCost = (product as unknown as Record<string, any>).variants[0]?.costPrice ? new Decimal((product as unknown as Record<string, any>).variants[0].costPrice) : new Decimal(0);
      let variantName = null;
      let sku = null;
      let barcode = null;

      if (item.productVariantId) {
        const variant = (product as unknown as Record<string, any>).variants.find((v: Record<string, unknown>) => v.id === item.productVariantId);
        if (!variant) throw new NotFoundException(`Variant ${item.productVariantId} not found in product ${product.id}`);
        if (variant.price) unitPrice = new Decimal(variant.price);
        if (variant.costPrice) unitCost = new Decimal(variant.costPrice);
        
        variantName = variant.sku || variant.id; 
        sku = variant.sku;
        barcode = variant.barcode;
      }

      const itemTotalPrice = unitPrice.mul(item.quantity);
      subtotal = subtotal.add(itemTotalPrice);
      totalCost = totalCost.add(unitCost.mul(item.quantity));

      orderItemsData.push({
        productId: product.id,
        productVariantId: item.productVariantId,
        productName: product.name,
        variantName,
        sku,
        barcode,
        quantity: item.quantity,
        unitPrice,
        totalPrice: itemTotalPrice,
        costPrice: unitCost,
        currency: 'DZD'
      });
    }

    const tax = new Decimal(0);
    const shippingCost = deliveryPrice;
    const total = subtotal.add(shippingCost).add(tax).sub(discount);
    
    if (total.lt(0)) throw new BadRequestException('Final total cannot be negative');
    if (discount.gt(subtotal.add(shippingCost))) throw new BadRequestException('Discount cannot be greater than subtotal + delivery');

    return this.prisma.$transaction(async (tx) => {
      let customer = await tx.customer.findUnique({
        where: { tenantId_phonePrimary: { tenantId, phonePrimary: customerPhone } }
      });
      if (!customer) {
        customer = await tx.customer.create({
          data: {
            tenantId,
            firstName: dto.customerName.split(' ')[0] || 'Unknown',
            lastName: dto.customerName.split(' ').slice(1).join(' ') || null,
            phonePrimary: customerPhone,
            phoneSecondary: customerPhone2 || null,
          }
        });
      }

      const storeUpdate = await tx.$queryRaw<{nextOrderSeq: number}[]>`
        UPDATE stores SET "nextOrderSeq" = "nextOrderSeq" + 1 
        WHERE id = ${storeId} AND "tenantId" = ${tenantId}
        RETURNING "nextOrderSeq";
      `;
      if (!storeUpdate.length) throw new NotFoundException('Store not found');
      
      const orderNumber = `ORD-${storeId.substring(0, 4).toUpperCase()}-${storeUpdate[0].nextOrderSeq}`;

      const order = await tx.order.create({
        data: {
          tenantId,
          customerId: customer.id,
          storeId,
          orderNumber,
          status: OrderStatus.DRAFT,
          paymentStatus: PaymentStatus.UNPAID,
          deliveryType: dto.deliveryType,
          storeShippingProviderId: dto.storeShippingProviderId,
          subtotal,
          discount,
          shippingCost,
          tax,
          total,
          totalCost,
          profit: total.sub(totalCost),
          currency: 'DZD',
          source: dto.source,
          externalReference: dto.externalReference,
          address: {
            create: {
              tenantId,
              customerName: dto.customerName,
              customerPhoneRaw,
              customerPhone,
              customerPhone2,
              address: dto.address,
              deliveryInstructions: dto.deliveryInstructions,
              wilayaId: dto.wilayaId,
              communeId: dto.communeId,
              postalCode: dto.postalCode
            }
          },
          items: {
            create: orderItemsData,
          },
          payment: {
            create: {
              tenantId,
              totalAmount: total,
              outstandingAmount: total,
            }
          },
          statusHistory: {
            create: {
              toStatus: OrderStatus.DRAFT,
              changedBy: membershipId,
            }
          }
        },
        include: { items: true, address: true }
      });

      await (tx as any).auditLog.create({
        data: {
          action: AuditAction.CREATE,
          entityType: 'Order',
          entityId: order.id,
          membershipId,
          tenantId,
          description: `Order created`,
        }
      });

      this.eventEmitter.emit('order.created', new OrderCreatedEvent(tenantId, storeId, order.id, order.orderNumber));

      return order;
    });
  }

  async findAll(tenantId: string, storeId: string, query: ListOrdersDto) {
    const where: Prisma.OrderWhereInput = { tenantId, storeId, deletedAt: null };

    if (query.status) where.status = query.status;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;
    
    if (query.phone) {
      where.address = {
        OR: [
          { customerPhone: { contains: query.phone } },
          { customerPhoneRaw: { contains: query.phone } },
        ]
      };
    }
    if (query.orderNumber) where.orderNumber = { contains: query.orderNumber, mode: 'insensitive' };
    if (query.warehouseId) where.warehouseId = query.warehouseId;
    
    if (query.startDate && query.endDate) {
      where.createdAt = { gte: new Date(query.startDate), lte: new Date(query.endDate) };
    }

    const page = query.page || 1;
    const limit = query.limit || 20;

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { address: true }
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(tenantId: string, storeId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId, storeId, deletedAt: null },
      include: { items: true, address: true, statusHistory: { orderBy: { createdAt: 'desc' } }, notes: { orderBy: { createdAt: 'desc' } } },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async transition(tenantId: string, storeId: string, orderId: string, dto: TransitionOrderDto, membershipId: string, providedTx?: Prisma.TransactionClient) {
    const runTransition = async (tx: Prisma.TransactionClient) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId, storeId, deletedAt: null },
        include: { items: true }
      });
      if (!order) throw new NotFoundException('Order not found');

      const fromStatus = order.status;
      const toStatus = dto.toStatus;

      if (fromStatus === toStatus) {
        throw new ConflictException(`Order is already in ${toStatus} status`);
      }

      if (fromStatus === OrderStatus.COMPLETED || fromStatus === OrderStatus.CANCELLED || fromStatus === OrderStatus.RETURNED || fromStatus === OrderStatus.FAILED) {
        throw new ConflictException(`Cannot transition out of final state ${fromStatus}`);
      }

      const validTransitions: Record<string, OrderStatus[]> = {
        [OrderStatus.DRAFT]: [OrderStatus.PENDING, OrderStatus.CANCELLED],
        [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED, OrderStatus.FAILED],
        [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
        [OrderStatus.PROCESSING]: [OrderStatus.PACKED, OrderStatus.CANCELLED],
        [OrderStatus.PACKED]: [OrderStatus.READY_TO_SHIP, OrderStatus.CANCELLED],
        [OrderStatus.READY_TO_SHIP]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
        [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED, OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED],
        [OrderStatus.DELIVERED]: [OrderStatus.COMPLETED, OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED],
        [OrderStatus.RETURN_REQUESTED]: [OrderStatus.RETURNED, OrderStatus.COMPLETED],
      };

      if (!validTransitions[fromStatus] || !validTransitions[fromStatus].includes(toStatus)) {
        throw new BadRequestException(`Invalid transition from ${fromStatus} to ${toStatus}`);
      }

      const updateResult = await tx.$executeRaw`
        UPDATE orders SET status = ${toStatus}::"OrderStatus"
        WHERE id = ${orderId} AND status = ${fromStatus}::"OrderStatus"
      `;
      if (updateResult === 0) {
        throw new ConflictException('Order state changed concurrently or is invalid');
      }

      const updateData: any = { updatedAt: new Date() };
      let finalWarehouseId = order.warehouseId;

      if (toStatus === OrderStatus.CONFIRMED) {
        if (!dto.warehouseId && !order.warehouseId) throw new BadRequestException('warehouseId is required to transition to CONFIRMED');
        
        if (dto.warehouseId) {
            const warehouse = await tx.warehouse.findFirst({
            where: { id: dto.warehouseId, tenantId, storeId, isActive: true },
            });
            if (!warehouse) throw new NotFoundException('Warehouse not found');
            finalWarehouseId = dto.warehouseId;
            updateData.warehouseId = finalWarehouseId;
        }

        updateData.confirmedAt = new Date();
        updateData.confirmerId = membershipId;

        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.reserveStockTx(tx, tenantId, finalWarehouseId as string, item.productVariantId, item.quantity, membershipId);
          }
        }
      }

      if (toStatus === OrderStatus.CANCELLED) {
        // If stock was reserved
        const statusesWithReservedStock: OrderStatus[] = [
            OrderStatus.CONFIRMED, 
            OrderStatus.PROCESSING, 
            OrderStatus.PACKED, 
            OrderStatus.READY_TO_SHIP
        ];
        if (statusesWithReservedStock.includes(fromStatus)) {
            if (!finalWarehouseId) throw new Error('Warehouse ID missing for reserved order');
            for (const item of order.items) {
            if (item.productVariantId) {
                await this.inventoryService.releaseStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity, membershipId);
            }
            }
        }
        updateData.cancelledAt = new Date();
        updateData.cancellationReason = dto.reason;
      }

      if (toStatus === OrderStatus.SHIPPED) {
        if (!finalWarehouseId) throw new Error('Warehouse ID missing for SHIPPED transition');
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.fulfillReservedStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity, membershipId);
          }
        }
        updateData.shippedAt = new Date();
      }

      if (toStatus === OrderStatus.DELIVERED) {
        updateData.deliveredAt = new Date();
      }

      if (toStatus === OrderStatus.RETURNED) {
        if (!finalWarehouseId) throw new Error('Warehouse ID missing for RETURNED transition');
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.returnStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity, membershipId);
          }
        }
        updateData.returnedAt = new Date();
      }

      if (Object.keys(updateData).length > 1) { // More than just updatedAt
        await tx.order.update({
          where: { id: orderId },
          data: updateData,
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus,
          toStatus,
          note: dto.reason,
          changedBy: membershipId,
        }
      });

      await (tx as any).auditLog.create({
        data: {
          action: AuditAction.STATUS_CHANGE,
          entityType: 'Order',
          entityId: orderId,
          membershipId,
          tenantId,
          description: `Status changed from ${fromStatus} to ${toStatus}`,
        }
      });

      if (toStatus === OrderStatus.CONFIRMED) this.eventEmitter.emit('order.confirmed', new OrderConfirmedEvent(tenantId, storeId, orderId));
      if (toStatus === OrderStatus.PACKED) this.eventEmitter.emit('order.packed', new OrderPackedEvent(tenantId, storeId, orderId));
      if (toStatus === OrderStatus.SHIPPED) this.eventEmitter.emit('order.shipped', new OrderShippedEvent(tenantId, storeId, orderId));
      if (toStatus === OrderStatus.DELIVERED) this.eventEmitter.emit('order.delivered', new OrderDeliveredEvent(tenantId, storeId, orderId));
      if (toStatus === OrderStatus.CANCELLED) this.eventEmitter.emit('order.cancelled', new OrderCancelledEvent(tenantId, storeId, orderId, dto.reason));
      if (toStatus === OrderStatus.RETURNED) this.eventEmitter.emit('order.returned', new OrderReturnedEvent(tenantId, storeId, orderId));
      if (toStatus === OrderStatus.COMPLETED) this.eventEmitter.emit('order.completed', new OrderCompletedEvent(tenantId, storeId, orderId));

      return tx.order.findUnique({ where: { id: orderId }, include: { address: true } });
    };

    if (providedTx) {
      return runTransition(providedTx);
    } else {
      return this.prisma.$transaction(runTransition);
    }
  }

  async addNote(tenantId: string, storeId: string, orderId: string, content: string, membershipId: string) {
    const order = await this.prisma.order.findFirst({
        where: { id: orderId, tenantId, storeId, deletedAt: null },
    });
    if (!order) throw new NotFoundException('Order not found');

    const note = await this.prisma.orderNote.create({
        data: {
            tenantId,
            orderId,
            content,
            membershipId
        }
    });

    await this.prisma.auditLog.create({
        data: {
          action: AuditAction.ORDER_NOTE_ADDED,
          entityType: 'Order',
          entityId: orderId,
          membershipId,
          tenantId,
          description: `Note added`,
        }
    });

    return note;
  }

  @OnEvent('payment.status.changed')
  async handlePaymentStatusChanged(event: PaymentStatusChangedEvent) {
    await this.prisma.order.update({
      where: { id: event.orderId, tenantId: event.tenantId },
      data: { paymentStatus: event.newStatus as PaymentStatus }
    });
  }
}
