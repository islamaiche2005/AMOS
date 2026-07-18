import { Injectable, NotFoundException, BadRequestException, ConflictException,  Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { TransitionOrderDto } from './dto/transition-order.dto';
import { ListOrdersDto } from './dto/list-orders.dto';
import { OrderStatus, Prisma,  DeliveryType } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
  ) {}

  private normalizePhone(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('00213')) {
      cleaned = '213' + cleaned.slice(5);
    } else if (cleaned.startsWith('0')) {
      cleaned = '213' + cleaned.slice(1);
    } else if (!cleaned.startsWith('213')) {
       // if it doesn't start with 213, maybe it's missing the code, but we must be strict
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

    const deliveryPrice = dto.deliveryType === DeliveryType.HOME ? rate.homeDeliveryPrice : rate.officeDeliveryPrice;

    // Validate products and variants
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
      let variantSnapshot = null;
      let skuSnapshot = null;

      if (item.productVariantId) {
        const variant = (product as unknown as Record<string, any>).variants.find((v: Record<string, unknown>) => v.id === item.productVariantId);
        if (!variant) throw new NotFoundException(`Variant ${item.productVariantId} not found in product ${product.id}`);
        if (variant.price) unitPrice = new Decimal(variant.price);
        if (variant.costPrice) unitCost = new Decimal(variant.costPrice);
        variantSnapshot = variant;
        skuSnapshot = variant.sku;
      }

      const itemTotalPrice = unitPrice.mul(item.quantity);
      subtotal = subtotal.add(itemTotalPrice);
      totalCost = totalCost.add(unitCost.mul(item.quantity));

      orderItemsData.push({
        productId: product.id,
        productVariantId: item.productVariantId,
        productName: product.name,
        quantity: item.quantity,
        unitPrice,
        totalPrice: itemTotalPrice,
        unitCost,
        variantSnapshot: variantSnapshot as any,
        skuSnapshot,
      });
    }

    const totalPrice = subtotal.add(deliveryPrice).sub(discount);
    if (totalPrice.lt(0)) throw new BadRequestException('Final total cannot be negative');
    if (discount.gt(subtotal.add(deliveryPrice))) throw new BadRequestException('Discount cannot be greater than subtotal + delivery');

    return this.prisma.$transaction(async (tx) => {
      // 1. Atomic Order Number Generation
      const storeUpdate = await tx.$queryRaw<{nextOrderSeq: number}[]>`
        UPDATE stores SET "nextOrderSeq" = "nextOrderSeq" + 1 
        WHERE id = ${storeId} AND "tenantId" = ${tenantId}
        RETURNING "nextOrderSeq";
      `;
      if (!storeUpdate.length) throw new NotFoundException('Store not found');
      
      const _seqNumber = storeUpdate[0].nextOrderSeq - 1; // Since we default to 1000 and want 1001?
      // Wait, if it defaults to 1000, the first update will make it 1001, so returning 1001. We use 1001.
      // The requirement: "nextOrderSeq means the last issued number. Default it accordingly and increment before returning. The first generated sequence must follow the documented design exactly."
      // So if default is 1000, increment -> 1001, use 1001.
      const orderNumber = `ORD-${storeId.substring(0, 4).toUpperCase()}-${storeUpdate[0].nextOrderSeq}`;

      const order = await tx.order.create({
        data: {
          tenantId,
          storeId,
          orderNumber,
          customerName: dto.customerName,
          customerPhone,
          customerPhoneRaw,
          customerPhone2,
          customerAddress: dto.customerAddress,
          customerNotes: dto.customerNotes,
          wilayaId: dto.wilayaId,
          deliveryType: dto.deliveryType,
          storeShippingProviderId: dto.storeShippingProviderId,
          subtotal,
          deliveryPrice,
          discount,
          totalPrice,
          totalCost,
          profit: totalPrice.sub(totalCost),
          source: dto.source,
          externalReference: dto.externalReference,
          status: OrderStatus.NEW,
          items: {
            create: orderItemsData,
          },
          statusHistory: {
            create: {
              toStatus: OrderStatus.NEW,
              changedBy: membershipId,
            }
          }
        },
        include: { items: true }
      });

      return order;
    });
  }

  async findAll(tenantId: string, storeId: string, query: ListOrdersDto) {
    const where: Prisma.OrderWhereInput = { tenantId, storeId, deletedAt: null };

    if (query.status) where.status = query.status;
    if (query.phone) {
      where.OR = [
        { customerPhone: { contains: query.phone } },
        { customerPhoneRaw: { contains: query.phone } },
      ];
    }
    if (query.orderNumber) where.orderNumber = { contains: query.orderNumber, mode: 'insensitive' };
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
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(tenantId: string, storeId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId, storeId, deletedAt: null },
      include: { items: true, statusHistory: { orderBy: { createdAt: 'desc' } } },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async update(tenantId: string, storeId: string, orderId: string, dto: any) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId, storeId, deletedAt: null },
    });
    if (!order) throw new NotFoundException('Order not found');

    const updateData: Prisma.OrderUpdateInput = { ...dto };
    if (dto.customerPhone) {
      updateData.customerPhone = this.normalizePhone(dto.customerPhone);
      updateData.customerPhoneRaw = dto.customerPhone; // keep raw in sync if updated explicitly
    }
    if (dto.customerPhone2) {
      updateData.customerPhone2 = this.normalizePhone(dto.customerPhone2);
    }

    if (dto.storeShippingProviderId || dto.wilayaId || dto.deliveryType || dto.discount !== undefined) {
      const newWilayaId = dto.wilayaId || order.wilayaId;
      const newProviderId = dto.storeShippingProviderId || order.storeShippingProviderId;
      const newDeliveryType = dto.deliveryType || order.deliveryType;
      const newDiscount = dto.discount !== undefined ? new Decimal(dto.discount) : order.discount;

      const rate = await this.prisma.shippingRate.findUnique({
        where: {
          storeShippingProviderId_wilayaId: {
            storeShippingProviderId: newProviderId,
            wilayaId: newWilayaId,
          }
        }
      });

      if (!rate) {
        throw new BadRequestException('Shipping rate not configured for the selected wilaya and provider.');
      }

      const deliveryPrice = newDeliveryType === 'HOME' ? rate.homeDeliveryPrice : rate.officeDeliveryPrice;
      const subtotal = order.subtotal;
      const totalPrice = subtotal.add(deliveryPrice).sub(newDiscount);
      
      if (totalPrice.lt(0)) throw new BadRequestException('Final total cannot be negative');

      updateData.deliveryPrice = deliveryPrice;
      updateData.totalPrice = totalPrice;
      updateData.profit = totalPrice.sub(order.totalCost || new Decimal(0));
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: updateData,
    });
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

      // Duplicate transition check
      if (fromStatus === toStatus) {
        throw new ConflictException(`Order is already in ${toStatus} status`);
      }

      // Final states check
      if (fromStatus === OrderStatus.DELIVERED || fromStatus === OrderStatus.CANCELLED || fromStatus === OrderStatus.RETURNED) {
        throw new ConflictException(`Cannot transition out of final state ${fromStatus}`);
      }

      // Valid transitions matrix
      const validTransitions: Record<string, OrderStatus[]> = {
        [OrderStatus.NEW]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
        [OrderStatus.CONFIRMED]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
        [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED, OrderStatus.RETURNED],
      };

      if (!validTransitions[fromStatus] || !validTransitions[fromStatus].includes(toStatus)) {
        throw new BadRequestException(`Invalid transition from ${fromStatus} to ${toStatus}`);
      }

      // Optimistic concurrency control for the transition
      const updateResult = await tx.$executeRaw`
        UPDATE orders SET status = ${toStatus}::"OrderStatus"
        WHERE id = ${orderId} AND status = ${fromStatus}::"OrderStatus"
      `;
      if (updateResult === 0) {
        throw new ConflictException('Order state changed concurrently or is invalid');
      }

      const updateData: any = {};
      let finalWarehouseId = order.warehouseId;

      // CONFIRMED transition rules
      if (toStatus === OrderStatus.CONFIRMED) {
        if (!dto.warehouseId) throw new BadRequestException('warehouseId is required to transition to CONFIRMED');
        const warehouse = await tx.warehouse.findFirst({
          where: { id: dto.warehouseId, tenantId, storeId, isActive: true },
        });
        if (!warehouse) throw new NotFoundException('Warehouse not found');
        
        finalWarehouseId = dto.warehouseId;
        updateData.warehouseId = finalWarehouseId;
        updateData.confirmedAt = new Date();
        updateData.confirmerId = membershipId;

        // Reserve stock
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.reserveStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity);
          }
        }
      } else if (order.warehouseId && dto.warehouseId && dto.warehouseId !== order.warehouseId) {
        // Warehouse cannot silently change after reservation
        throw new BadRequestException('Warehouse cannot be changed after reservation');
      }

      // CANCELLED from CONFIRMED rule
      if (toStatus === OrderStatus.CANCELLED && fromStatus === OrderStatus.CONFIRMED) {
        if (!finalWarehouseId) throw new Error('Warehouse ID missing for reserved order');
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.releaseStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity);
          }
        }
        updateData.cancelledAt = new Date();
        updateData.cancellationReason = dto.reason;
      } else if (toStatus === OrderStatus.CANCELLED && fromStatus === OrderStatus.NEW) {
        updateData.cancelledAt = new Date();
        updateData.cancellationReason = dto.reason;
      }

      // SHIPPED rule
      if (toStatus === OrderStatus.SHIPPED) {
        if (!finalWarehouseId) throw new Error('Warehouse ID missing for SHIPPED transition');
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.fulfillReservedStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity);
          }
        }
        updateData.shippedAt = new Date();
      }

      // DELIVERED rule
      if (toStatus === OrderStatus.DELIVERED) {
        updateData.deliveredAt = new Date();
      }

      // RETURNED rule
      if (toStatus === OrderStatus.RETURNED) {
        if (!finalWarehouseId) throw new Error('Warehouse ID missing for RETURNED transition');
        for (const item of order.items) {
          if (item.productVariantId) {
            await this.inventoryService.returnStockTx(tx, tenantId, finalWarehouseId, item.productVariantId, item.quantity);
          }
        }
        updateData.returnedAt = new Date();
      }

      // Update order timestamps and warehouse
      if (Object.keys(updateData).length > 0) {
        await tx.order.update({
          where: { id: orderId },
          data: updateData,
        });
      }

      // Create history
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus,
          toStatus,
          note: dto.reason,
          changedBy: membershipId,
        }
      });

      return tx.order.findUnique({ where: { id: orderId } });
    };

    if (providedTx) {
      return runTransition(providedTx);
    } else {
      return this.prisma.$transaction(runTransition);
    }
  }
}
