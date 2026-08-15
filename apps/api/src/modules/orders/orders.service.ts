import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { QueryOrderDto } from './dto/query-order.dto';
import { DeliveryType, OrderStatus, Prisma, ShippingPricingDeliveryMode } from '@prisma/client';
import { PricingService } from '../pricing/pricing.service';
import { AuditService } from '../audit/audit.service';

import { EventEmitter2 } from '@nestjs/event-emitter';

export interface OrderCreationContext {
  currency?: string;
  shippingPricing?: {
    commune?: string;
    deliveryMode: ShippingPricingDeliveryMode;
    storeShippingProviderId?: string;
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private generateOrderNumber(): string {
    return `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }

  async create(
    tenantId: string,
    userId: string,
    dto: CreateOrderDto,
    context: OrderCreationContext = {},
  ) {
    // 1. Calculate totals using Pricing Engine pipeline OUTSIDE the transaction
    let couponId: string | undefined = undefined;
    if (dto.couponCode) {
      const coupon = await this.prisma.coupon.findUnique({
        where: { tenantId_code: { tenantId, code: dto.couponCode } },
      });
      if (!coupon) {
        throw new BadRequestException(`Coupon ${dto.couponCode} not found`);
      }
      couponId = coupon.id;
    }

    const pricingContext = await this.pricingService.calculateOrderTotals({
      tenantId,
      storeId: dto.storeId,
      customerId: dto.customerId,
      items: dto.items.map(i => ({
        productId: i.productId,
        productVariantId: i.productVariantId,
        quantity: i.quantity,
      })),
      couponId,
      shippingMethodId: dto.shippingMethodId,
      wilayaId: dto.wilayaId,
      deliveryType: dto.deliveryType,
      storeShippingPricing: context.shippingPricing ? {
        ...context.shippingPricing,
        currency: context.currency ?? 'DZD',
      } : undefined,
    });

    const createdOrder = await this.prisma.$transaction(async (tx) => {
      // 2. Prepare items and reserve inventory
      // 1. Calculate totals and prepare items
      const itemsData: any[] = [];

      for (const item of dto.items) {
        if (item.quantity <= 0) {
          throw new BadRequestException('Quantity must be greater than zero');
        }

        const product = await tx.product.findFirst({
          where: { id: item.productId, tenantId, storeId: dto.storeId, deletedAt: null },
        });
        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found`);
        }

        const variant = await tx.productVariant.findFirst({
          where: {
            id: item.productVariantId,
            tenantId,
            productId: item.productId,
            isActive: true,
            product: { storeId: dto.storeId, tenantId, deletedAt: null },
          },
        });
        if (!variant) {
          throw new NotFoundException(`Variant ${item.productVariantId} not found or invalid`);
        }

        const inventory = await tx.inventory.findFirst({
          where: { productVariantId: variant.id, tenantId },
        });

        if (!inventory) {
          throw new BadRequestException(`No inventory record found for variant ${variant.id}`);
        }

        if (inventory.available < item.quantity) {
          throw new BadRequestException(`Unavailable inventory for variant ${variant.id}`);
        }

        // We only check inventory here, we do not reserve it yet.
        // Reservation happens when status changes to CONFIRMED.

        const unitPrice = variant.price ? Number(variant.price.toString()) : 0;
        const totalPrice = unitPrice * item.quantity;

        itemsData.push({
          productId: product.id,
          productVariantId: variant.id,
          productName: product.name,
          sku: variant.sku,
          barcode: variant.barcode,
          quantity: item.quantity,
          unitPrice: new Prisma.Decimal(unitPrice),
          totalPrice: new Prisma.Decimal(totalPrice),
          currency: context.currency,
        });
      }

      // 2. Resolve Customer
      let finalCustomerId = dto.customerId;
      if (!finalCustomerId && dto.customerPhone) {
        let customer = await tx.customer.findFirst({
          where: { tenantId, phonePrimary: dto.customerPhone }
        });
        if (!customer) {
          customer = await tx.customer.create({
            data: {
              tenantId,
              firstName: dto.customerName || 'Guest',
              phonePrimary: dto.customerPhone,
              phoneSecondary: dto.customerPhone2,
              email: dto.customerEmail,
            }
          });
        }
        finalCustomerId = customer.id;
      }

      // 3. Create Order
      const order = await tx.order.create({
        data: {
          tenantId,
          storeId: dto.storeId,
          deliveryType: dto.deliveryType,
          storeShippingProviderId: context.shippingPricing?.storeShippingProviderId,
          currency: context.currency,
          customerId: finalCustomerId,
          notes: dto.notes ? {
            create: [
              {
                content: dto.notes,
                tenant: { connect: { id: tenantId } },
              }
            ]
          } : undefined,
          orderNumber: this.generateOrderNumber(),
          status: OrderStatus.PENDING,
          subtotal: new Prisma.Decimal(pricingContext.subtotal),
          shippingCost: new Prisma.Decimal(pricingContext.shippingCost),
          discountTotal: new Prisma.Decimal(pricingContext.discountTotal),
          total: new Prisma.Decimal(pricingContext.grandTotal),
          couponId: pricingContext.appliedCouponId,
          couponUsages: pricingContext.appliedCouponId ? {
            create: [
              {
                couponId: pricingContext.appliedCouponId,
                customerId: dto.customerId,
              }
            ]
          } : undefined,
          items: {
            create: itemsData,
          },
          address: (dto.customerName && dto.customerPhone && dto.wilayaId && dto.address) ? {
            create: {
              tenantId,
              customerName: dto.customerName,
              customerPhone: dto.customerPhone,
              customerPhoneRaw: dto.customerPhone,
              customerPhone2: dto.customerPhone2,
              address: dto.address,
              wilayaId: dto.wilayaId,
              communeId: dto.communeId,
              deliveryInstructions: dto.deliveryInstructions,
            }
          } : undefined,
        },
        include: {
          items: true,
          address: true,
          customer: true,
        },
      });

      return order;
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: dto.storeId,
      module: 'Orders',
      action: 'orders.create',
      entityType: 'Order',
      entityId: createdOrder.id,
      after: createdOrder,
    });

    this.eventEmitter.emit('order.created', { order: createdOrder });

    return createdOrder;
  }

  async findAll(tenantId: string, query: QueryOrderDto) {
    const { page = 1, limit = 10, storeId, customerId, status } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      tenantId,
      deletedAt: null,
    };

    if (storeId) where.storeId = storeId;
    if (customerId) where.customerId = customerId;
    if (status) where.status = status as OrderStatus;

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          storeId: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          subtotal: true,
          discountTotal: true,
          shippingCost: true,
          total: true,
          currency: true,
          createdAt: true,
          updatedAt: true,
          items: {
            select: {
              id: true, orderId: true, productId: true, productVariantId: true,
              productName: true, variantName: true, sku: true, barcode: true,
              quantity: true, unitPrice: true, totalPrice: true, currency: true,
            },
          },
          address: {
            select: {
              id: true, customerName: true, customerPhone: true, address: true,
              wilayaId: true, communeId: true, deliveryInstructions: true,
              wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true } },
            },
          },
          customer: {
            select: {
              id: true, firstName: true, lastName: true,
              phonePrimary: true, phoneSecondary: true,
            },
          },
          confirmation: { select: { status: true } },
          fulfillment: { select: { status: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOperationalDetail(tenantId: string, storeId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId, storeId, deletedAt: null },
      select: {
        id: true,
        storeId: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        deliveryType: true,
        subtotal: true,
        shippingCost: true,
        total: true,
        currency: true,
        customer: {
          select: {
            firstName: true,
            lastName: true,
            phonePrimary: true,
            phoneSecondary: true,
          },
        },
        address: {
          select: {
            customerName: true,
            customerPhone: true,
            customerPhone2: true,
            address: true,
            communeId: true,
            wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true } },
          },
        },
        items: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            productId: true,
            productVariantId: true,
            productName: true,
            variantName: true,
            sku: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
            currency: true,
          },
        },
        confirmation: { select: { status: true } },
        fulfillment: {
          select: {
            status: true,
            warehouse: { select: { id: true, name: true, code: true } },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
        shipments: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: {
            id: true,
            canonicalStatus: true,
            createdAt: true,
            updatedAt: true,
            provider: { select: { id: true, code: true, name: true } },
            packages: {
              orderBy: { packageNumber: 'asc' },
              take: 1,
              select: { trackingNumber: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found in tenant/store scope');
    }

    const address = order.address;
    const customerName = address?.customerName ||
      [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ') ||
      null;
    const shipment = order.shipments[0] ?? null;
    return {
      order: {
        id: order.id,
        storeId: order.storeId,
        reference: order.orderNumber,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        currency: order.currency,
        subtotal: Number(order.subtotal),
        shipping: Number(order.shippingCost),
        total: Number(order.total),
      },
      customer: {
        name: customerName,
        phone: address?.customerPhone || order.customer?.phonePrimary || null,
        secondaryPhone: address?.customerPhone2 || order.customer?.phoneSecondary || null,
      },
      delivery: {
        wilaya: address?.wilaya ?? null,
        commune: address?.communeId ?? null,
        address: address?.address ?? null,
        mode: order.deliveryType === DeliveryType.OFFICE
          ? ShippingPricingDeliveryMode.STOP_DESK
          : order.deliveryType === DeliveryType.HOME
            ? ShippingPricingDeliveryMode.HOME
            : null,
      },
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productVariantId: item.productVariantId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        lineTotal: Number(item.totalPrice),
        currency: item.currency,
      })),
      operational: {
        commerceState: order.status,
        confirmationState: order.confirmation?.status ?? null,
        fulfillmentState: order.fulfillment?.status ?? null,
        warehouse: order.fulfillment?.warehouse ?? order.warehouse ?? null,
      },
      shipment: shipment
        ? {
            id: shipment.id,
            state: shipment.canonicalStatus,
            provider: shipment.provider,
            trackingNumber: shipment.packages[0]?.trackingNumber ?? null,
            createdAt: shipment.createdAt,
            updatedAt: shipment.updatedAt,
          }
        : null,
    };
  }

  async findOne(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { items: true, address: true, customer: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateStatus(tenantId: string, userId: string, id: string, dto: UpdateOrderStatusDto) {
    let action = 'orders.update_status';
    if (dto.status === OrderStatus.CONFIRMED) action = 'orders.confirm';
    if (dto.status === OrderStatus.CANCELLED) action = 'orders.cancel';
    if (dto.status === OrderStatus.SHIPPED) action = 'orders.ship';
    if (dto.status === OrderStatus.DELIVERED) action = 'orders.deliver';

    const { updatedOrder, before } = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      // If already cancelled, do nothing
      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException('Order is already cancelled');
      }

      const updateData: Prisma.OrderUpdateInput = {
        status: dto.status,
      };

      if (dto.status === OrderStatus.CONFIRMED) {
        updateData.confirmedAt = new Date();
      } else if (dto.status === OrderStatus.SHIPPED) {
        updateData.shippedAt = new Date();
      } else if (dto.status === OrderStatus.DELIVERED) {
        updateData.deliveredAt = new Date();
      }

      // Handle Inventory Reservation and Release
      const reservedStatuses: OrderStatus[] = [
        OrderStatus.CONFIRMED,
        OrderStatus.PROCESSING,
        OrderStatus.PACKED,
        OrderStatus.READY_TO_SHIP,
        OrderStatus.IN_TRANSIT,
        OrderStatus.SHIPPED,
        OrderStatus.DELIVERED
      ];

      const oldStatusWasReserved = reservedStatuses.includes(order.status);
      const newStatusIsReserved = reservedStatuses.includes(dto.status);

      if (!oldStatusWasReserved && newStatusIsReserved) {
        // We are moving from a non-reserved state (like PENDING) to a reserved state (like CONFIRMED)
        // Need to RESERVE inventory
        for (const item of order.items) {
          if (!item.productVariantId) continue;

          const inventory = await tx.inventory.findFirst({
            where: { productVariantId: item.productVariantId, tenantId },
          });

          if (inventory) {
            if (inventory.available < item.quantity) {
              throw new BadRequestException(`Unavailable inventory for variant ${item.productVariantId}`);
            }
            await tx.inventory.update({
              where: { id: inventory.id },
              data: {
                reserved: { increment: item.quantity },
                available: { decrement: item.quantity },
              },
            });
          }
        }
      } else if (oldStatusWasReserved && dto.status === OrderStatus.CANCELLED) {
        // Cancellation releases a reservation because the stock never completed
        // the physical return receiving/inspection workflow.
        updateData.cancelledAt = new Date();

        for (const item of order.items) {
          if (!item.productVariantId) continue;

          const inventory = await tx.inventory.findFirst({
            where: { productVariantId: item.productVariantId, tenantId },
          });

          if (inventory) {
            await tx.inventory.update({
              where: { id: inventory.id },
              data: {
                reserved: { decrement: item.quantity },
                available: { increment: item.quantity },
              },
            });
          }
        }
      } else if (dto.status === OrderStatus.CANCELLED) {
        updateData.cancelledAt = new Date();
      } else if (dto.status === OrderStatus.RETURNED) {
        // Legacy Order.status remains compatible, but status alone must never
        // make physical returned stock sellable. Receiving, inspection, and an
        // explicit inventory movement are separate canonical operations.
        updateData.returnedAt = new Date();
      }

      const updatedOrder = await tx.order.update({
        where: { id },
        data: updateData,
        include: { items: true, address: true, customer: true },
      });
      return { updatedOrder, before: order };
    });

    this.auditService.logAction({
      tenantId,
      userId,
      storeId: updatedOrder.storeId,
      module: 'Orders',
      action,
      entityType: 'Order',
      entityId: id,
      before,
      after: updatedOrder,
    });

    this.eventEmitter.emit('order.updated', { order: updatedOrder });

    return updatedOrder;
  }
}
