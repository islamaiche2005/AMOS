import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { QueryOrderDto } from './dto/query-order.dto';
import { DeliveryType, OrderStatus, Prisma, ShippingPricingDeliveryMode } from '@prisma/client';
import { PricingService } from '../pricing/pricing.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../outbox/outbox.service';
import {
  buildSelectedAttributes,
  buildShippingSnapshot,
  CheckoutIdempotencyContext,
  formatOrderNumber,
  readShippingSnapshot,
} from './order-commercial-integrity';

import { EventEmitter2 } from '@nestjs/event-emitter';

export interface OrderCreationContext {
  currency?: string;
  checkoutIdempotency?: CheckoutIdempotencyContext;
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
    private readonly outboxService: OutboxService,
  ) {}

  private toMoney(value: Prisma.Decimal.Value, field: string): Prisma.Decimal {
    const amount = new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    if (!amount.isFinite() || amount.isNegative()) {
      throw new BadRequestException(`${field} must be a non-negative monetary amount`);
    }
    return amount;
  }

  private isPrismaCode(error: unknown, code: string): boolean {
    return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === code);
  }

  private async findIdempotentOrder(
    database: Prisma.TransactionClient | PrismaService,
    tenantId: string,
    storeId: string,
    idempotency: CheckoutIdempotencyContext,
  ): Promise<any | null> {
    const include = { items: true, address: true, customer: true } as const;
    const cached = idempotency.cachedOrderId
      ? await database.order.findFirst({
          where: {
            id: idempotency.cachedOrderId,
            tenantId,
            storeId,
            checkoutIdempotencyKeyHash: idempotency.keyHash,
          },
          include,
        })
      : null;
    const existing = cached ?? await database.order.findFirst({
      where: { tenantId, storeId, checkoutIdempotencyKeyHash: idempotency.keyHash },
      include,
    });
    if (!existing) return null;
    if (existing.checkoutRequestHash !== idempotency.requestHash) {
      throw new ConflictException('Idempotency key already used with a different request');
    }
    return existing;
  }

  private safeOrderResult(order: any): any {
    const {
      checkoutIdempotencyKeyHash: _keyHash,
      checkoutRequestHash: _requestHash,
      orderSequence: _orderSequence,
      discountSnapshot: _discountSnapshot,
      shippingSnapshot: _shippingSnapshot,
      ...safe
    } = order;
    return safe;
  }

  private resolveDeliveryMode(
    deliveryType?: DeliveryType,
  ): ShippingPricingDeliveryMode | undefined {
    if (deliveryType === DeliveryType.HOME) return ShippingPricingDeliveryMode.HOME;
    if (deliveryType === DeliveryType.OFFICE) return ShippingPricingDeliveryMode.STOP_DESK;
    return undefined;
  }

  async create(
    tenantId: string,
    userId: string | undefined,
    dto: CreateOrderDto,
    context: OrderCreationContext = {},
  ) {
    if (!dto.items?.length) throw new BadRequestException('Order items cannot be empty');
    const currency = (context.currency ?? 'DZD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new BadRequestException('Invalid order currency');
    const deliveryMode = context.shippingPricing?.deliveryMode
      ?? this.resolveDeliveryMode(dto.deliveryType);
    const shippingPricing = deliveryMode
      ? {
          commune: context.shippingPricing?.commune ?? dto.communeId,
          deliveryMode,
          storeShippingProviderId: context.shippingPricing?.storeShippingProviderId,
        }
      : undefined;
    if (!shippingPricing || !dto.wilayaId) {
      throw new BadRequestException('Canonical delivery mode and Wilaya are required');
    }

    const maxAttempts = 3;
    let committed: { order: any; created: boolean } | undefined;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        committed = await this.prisma.$transaction(async (tx) => {
          if (context.checkoutIdempotency) {
            const replay = await this.findIdempotentOrder(
              tx,
              tenantId,
              dto.storeId,
              context.checkoutIdempotency,
            );
            if (replay) return { order: replay, created: false };
          }

          const store = await tx.store.findFirst({
            where: {
              id: dto.storeId,
              tenantId,
              isActive: true,
              deletedAt: null,
            },
            select: { id: true },
          });
          if (!store) throw new BadRequestException('Target store is unavailable');

          let finalCustomerId = dto.customerId;
          if (finalCustomerId) {
            const customer = await tx.customer.findFirst({
              where: { id: finalCustomerId, tenantId, deletedAt: null },
              select: { id: true },
            });
            if (!customer) throw new NotFoundException('Customer not found in tenant scope');
          } else if (dto.customerPhone) {
            let customer = await tx.customer.findFirst({
              where: { tenantId, phonePrimary: dto.customerPhone, deletedAt: null },
            });
            if (!customer) {
              customer = await tx.customer.create({
                data: {
                  tenantId,
                  firstName: dto.customerName || 'Guest',
                  phonePrimary: dto.customerPhone,
                  phoneSecondary: dto.customerPhone2,
                  email: dto.customerEmail,
                },
              });
            }
            finalCustomerId = customer.id;
          }

          const coupon = dto.couponCode
            ? await tx.coupon.findFirst({
                where: {
                  tenantId,
                  code: dto.couponCode,
                  OR: [{ storeId: null }, { storeId: dto.storeId }],
                },
              })
            : null;
          if (dto.couponCode && !coupon) {
            throw new BadRequestException(`Coupon ${dto.couponCode} not found`);
          }

          const pricingContext = await this.pricingService.calculateOrderTotals({
            tenantId,
            storeId: dto.storeId,
            customerId: finalCustomerId,
            items: dto.items.map((item) => ({
              productId: item.productId,
              productVariantId: item.productVariantId,
              quantity: item.quantity,
            })),
            couponId: coupon?.id,
            wilayaId: dto.wilayaId,
            deliveryType: shippingPricing.deliveryMode === ShippingPricingDeliveryMode.HOME
              ? DeliveryType.HOME
              : DeliveryType.OFFICE,
            storeShippingPricing: { ...shippingPricing, currency },
          }, tx);
          if (!pricingContext.shippingResolution) {
            throw new BadRequestException('Authoritative shipping resolution is required');
          }

          const wilaya = await tx.wilaya.findUnique({
            where: { id: dto.wilayaId },
            select: { id: true, code: true },
          });
          if (!wilaya) throw new BadRequestException('Selected Wilaya is not configured');

          const itemsData: Prisma.OrderItemCreateWithoutOrderInput[] = [];
          let itemSubtotal = new Prisma.Decimal(0);
          for (const [index, item] of dto.items.entries()) {
            if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
              throw new BadRequestException('Quantity must be a positive integer');
            }
            const variant = await tx.productVariant.findFirst({
              where: {
                id: item.productVariantId,
                tenantId,
                productId: item.productId,
                isActive: true,
                product: { storeId: dto.storeId, tenantId, deletedAt: null },
              },
              select: {
                id: true,
                name: true,
                sku: true,
                barcode: true,
                price: true,
                product: { select: { id: true, name: true } },
                attributeValues: {
                  select: {
                    attributeValue: {
                      select: {
                        id: true,
                        value: true,
                        attribute: { select: { id: true, name: true } },
                      },
                    },
                  },
                },
              },
            });
            if (!variant) {
              throw new NotFoundException(`Variant ${item.productVariantId} not found or invalid`);
            }
            const inventory = await tx.inventory.findFirst({
              where: {
                productVariantId: variant.id,
                tenantId,
                warehouse: { tenantId, storeId: dto.storeId, isActive: true, deletedAt: null },
              },
              select: { id: true, available: true },
            });
            if (!inventory) {
              throw new BadRequestException(`No inventory record found for variant ${variant.id}`);
            }
            if (inventory.available < item.quantity) {
              throw new BadRequestException(`Unavailable inventory for variant ${variant.id}`);
            }

            const pricedItem = pricingContext.items[index];
            if (!pricedItem
              || pricedItem.productId !== item.productId
              || pricedItem.productVariantId !== item.productVariantId) {
              throw new BadRequestException('Pricing result does not match the requested order lines');
            }
            const unitPrice = this.toMoney(variant.price, 'Unit price');
            if (!unitPrice.equals(this.toMoney(pricedItem.unitPrice, 'Priced unit price'))) {
              throw new BadRequestException('Product price changed during order creation');
            }
            const totalPrice = unitPrice.mul(item.quantity).toDecimalPlaces(2);
            itemSubtotal = itemSubtotal.plus(totalPrice);
            itemsData.push({
              product: { connect: { id: variant.product.id } },
              productVariant: { connect: { id: variant.id } },
              productName: variant.product.name,
              variantName: variant.name,
              selectedAttributes: buildSelectedAttributes(variant.attributeValues) as unknown as Prisma.InputJsonValue,
              sku: variant.sku,
              barcode: variant.barcode,
              quantity: item.quantity,
              unitPrice,
              totalPrice,
              currency,
            });
          }

          const subtotal = this.toMoney(pricingContext.subtotal, 'Subtotal');
          const shippingTotal = this.toMoney(pricingContext.shippingCost, 'Shipping total');
          const couponDiscount = this.toMoney(pricingContext.couponDiscount, 'Coupon discount');
          const automaticDiscount = this.toMoney(pricingContext.discountTotal, 'Automatic discount');
          const discountTotal = automaticDiscount.plus(couponDiscount).toDecimalPlaces(2);
          const taxTotal = this.toMoney(pricingContext.taxTotal, 'Tax total');
          if (!itemSubtotal.equals(subtotal)) {
            throw new BadRequestException('Persisted item subtotal does not match authoritative pricing');
          }
          if (discountTotal.greaterThan(subtotal)) {
            throw new BadRequestException('Discount total cannot exceed the order subtotal');
          }
          const total = subtotal.plus(shippingTotal).plus(taxTotal).minus(discountTotal).toDecimalPlaces(2);
          if (!total.equals(this.toMoney(pricingContext.grandTotal, 'Grand total'))) {
            throw new BadRequestException('Order totals do not reconcile');
          }

          const ruleFreeShipping = pricingContext.shippingResolution.explicitFreeShipping;
          const couponFreeShipping = Boolean(pricingContext.freeShippingApplied);
          if (shippingTotal.isZero() && !ruleFreeShipping && !couponFreeShipping) {
            throw new BadRequestException('Zero shipping requires explicit free-shipping intent');
          }
          const shippingSnapshot = buildShippingSnapshot({
            deliveryMode: shippingPricing.deliveryMode,
            amount: shippingTotal.toFixed(2),
            currency,
            wilayaId: wilaya.id,
            wilayaCode: wilaya.code,
            commune: shippingPricing.commune?.trim() || null,
            storeShippingProviderId: shippingPricing.storeShippingProviderId ?? null,
            explicitFreeShipping: ruleFreeShipping || couponFreeShipping,
            freeShippingSource: couponFreeShipping ? 'COUPON' : ruleFreeShipping ? 'RULE' : null,
            lines: pricingContext.shippingResolution.lines.map((line) => ({
              productId: line.productId,
              productVariantId: line.productVariantId,
              ruleId: line.ruleId,
              amount: this.toMoney(line.amount, 'Shipping line amount').toFixed(2),
              explicitFreeShipping: line.explicitFreeShipping,
            })),
          });
          const discountSnapshot = {
            version: 1,
            couponId: coupon?.id ?? null,
            code: coupon?.code ?? null,
            type: coupon?.type ?? null,
            configuredValue: coupon ? this.toMoney(coupon.value, 'Coupon value').toFixed(2) : null,
            appliedAmount: couponDiscount.toFixed(2),
            freeShippingApplied: couponFreeShipping,
          };

          const sequence = await tx.store.update({
            where: { id: store.id },
            data: { nextOrderSeq: { increment: 1 } },
            select: { nextOrderSeq: true },
          });
          const order = await tx.order.create({
            data: {
              tenantId,
              storeId: dto.storeId,
              orderSequence: sequence.nextOrderSeq,
              orderNumber: formatOrderNumber(dto.storeId, sequence.nextOrderSeq),
              checkoutIdempotencyKeyHash: context.checkoutIdempotency?.keyHash,
              checkoutRequestHash: context.checkoutIdempotency?.requestHash,
              deliveryType: shippingPricing.deliveryMode === ShippingPricingDeliveryMode.HOME
                ? DeliveryType.HOME
                : DeliveryType.OFFICE,
              storeShippingProviderId: shippingPricing.storeShippingProviderId,
              currency,
              customerId: finalCustomerId,
              notes: dto.notes ? {
                create: [{ content: dto.notes, tenant: { connect: { id: tenantId } } }],
              } : undefined,
              status: OrderStatus.PENDING,
              subtotal,
              shippingCost: shippingTotal,
              discountTotal,
              discountSnapshot,
              shippingSnapshot: shippingSnapshot as unknown as Prisma.InputJsonValue,
              total,
              couponId: pricingContext.appliedCouponId,
              couponUsages: pricingContext.appliedCouponId ? {
                create: [{ couponId: pricingContext.appliedCouponId, customerId: finalCustomerId }],
              } : undefined,
              items: { create: itemsData },
              address: (dto.customerName && dto.customerPhone && dto.address) ? {
                create: {
                  tenantId,
                  customerName: dto.customerName,
                  customerPhone: dto.customerPhone,
                  customerPhoneRaw: dto.customerPhone,
                  customerPhone2: dto.customerPhone2,
                  address: dto.address,
                  wilayaId: wilaya.id,
                  communeId: shippingPricing.commune,
                  deliveryInstructions: dto.deliveryInstructions,
                },
              } : undefined,
            },
            include: { items: true, address: true, customer: true },
          });

          await this.outboxService.write(tx, this.outboxService.build({
            eventType: 'order.created.v1',
            eventVersion: 1,
            tenantId,
            storeId: dto.storeId,
            aggregateType: 'Order',
            aggregateId: order.id,
            actorId: userId,
            payload: {
              orderId: order.id,
              orderNumber: order.orderNumber,
              currency,
              subtotal: subtotal.toFixed(2),
              discountTotal: discountTotal.toFixed(2),
              shippingTotal: shippingTotal.toFixed(2),
              total: total.toFixed(2),
            },
          }));
          return { order, created: true };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (context.checkoutIdempotency && this.isPrismaCode(error, 'P2002')) {
          const replay = await this.findIdempotentOrder(
            this.prisma,
            tenantId,
            dto.storeId,
            context.checkoutIdempotency,
          );
          if (replay) {
            committed = { order: replay, created: false };
            break;
          }
        }
        if (attempt < maxAttempts
          && (this.isPrismaCode(error, 'P2034') || this.isPrismaCode(error, 'P2002'))) {
          continue;
        }
        throw error;
      }
    }
    if (!committed) throw new ConflictException('Order creation could not be committed safely');
    const result = this.safeOrderResult(committed.order);
    if (!committed.created) return result;

    await this.auditService.logAction({
      tenantId,
      userId,
      storeId: dto.storeId,
      module: 'Orders',
      action: 'orders.create',
      entityType: 'Order',
      entityId: committed.order.id,
      after: result,
    });

    this.eventEmitter.emit('order.created', { order: result });

    return result;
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
              selectedAttributes: true, quantity: true, unitPrice: true,
              totalPrice: true, currency: true,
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
        discountTotal: true,
        shippingCost: true,
        total: true,
        currency: true,
        shippingSnapshot: true,
        customer: {
          select: {
            id: true,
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
            selectedAttributes: true,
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
        returns: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 10,
          select: {
            id: true,
            status: true,
            reason: true,
            receivedAt: true,
            inspectedAt: true,
            closedAt: true,
            createdAt: true,
            warehouse: { select: { id: true, name: true, code: true } },
            items: {
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                orderItemId: true,
                quantity: true,
                disposition: true,
                orderItem: {
                  select: {
                    productName: true,
                    variantName: true,
                    selectedAttributes: true,
                    sku: true,
                  },
                },
              },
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
    const shippingSnapshot = readShippingSnapshot(order.shippingSnapshot);
    return {
      order: {
        id: order.id,
        storeId: order.storeId,
        reference: order.orderNumber,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        currency: order.currency,
        subtotal: Number(order.subtotal),
        discount: Number(order.discountTotal),
        shipping: Number(order.shippingCost),
        total: Number(order.total),
      },
      customer: {
        id: order.customer?.id ?? null,
        name: customerName,
        phone: address?.customerPhone || order.customer?.phonePrimary || null,
        secondaryPhone: address?.customerPhone2 || order.customer?.phoneSecondary || null,
      },
      delivery: {
        wilaya: address?.wilaya ?? null,
        commune: address?.communeId ?? null,
        address: address?.address ?? null,
        mode: shippingSnapshot?.deliveryMode
          ?? (order.deliveryType === DeliveryType.OFFICE
            ? ShippingPricingDeliveryMode.STOP_DESK
            : order.deliveryType === DeliveryType.HOME
              ? ShippingPricingDeliveryMode.HOME
              : null),
      },
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productVariantId: item.productVariantId,
        productName: item.productName,
        variantName: item.variantName,
        selectedAttributes: Array.isArray(item.selectedAttributes)
          ? item.selectedAttributes
          : [],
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
      returns: order.returns.map((orderReturn) => ({
        id: orderReturn.id,
        state: orderReturn.status,
        reason: orderReturn.reason,
        warehouse: orderReturn.warehouse,
        receivedAt: orderReturn.receivedAt,
        inspectedAt: orderReturn.inspectedAt,
        closedAt: orderReturn.closedAt,
        createdAt: orderReturn.createdAt,
        items: orderReturn.items.map((item) => ({
          id: item.id,
          orderItemId: item.orderItemId,
          quantity: item.quantity,
          disposition: item.disposition,
          snapshot: {
            productName: item.orderItem.productName,
            variantName: item.orderItem.variantName,
            selectedAttributes: Array.isArray(item.orderItem.selectedAttributes)
              ? item.orderItem.selectedAttributes
              : [],
            sku: item.orderItem.sku,
          },
        })),
      })),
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

    return this.safeOrderResult(order);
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
