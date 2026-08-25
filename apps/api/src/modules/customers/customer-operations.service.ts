import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CodStatus,
  ConfirmationStatus,
  OrderStatus,
  Prisma,
  ReturnStatus,
  ShipmentStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { readShippingSnapshot } from '../orders/order-commercial-integrity';
import {
  CustomerOperationsQueryDto,
  CustomerOrderHistoryQueryDto,
} from './dto/customer-operations.dto';

const MIN_RELIABILITY_SAMPLE = 3;
const MAX_DUPLICATE_CANDIDATES = 20;

type PhoneEvidence = { e164: string; national: string };

@Injectable()
export class CustomerOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly algeriaCommercePack: AlgeriaCommercePackService,
  ) {}

  async list(tenantId: string, storeId: string, query: CustomerOperationsQueryDto) {
    await this.assertStore(tenantId, storeId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const orderEvidence = this.orderEvidence(tenantId, storeId, query);
    const where: Prisma.CustomerWhereInput = {
      tenantId,
      deletedAt: null,
      orders: { some: orderEvidence },
      ...(query.search?.trim() ? { OR: this.searchFilters(query.search) } : {}),
    };

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ lastOrderAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phonePrimary: true,
          phoneSecondary: true,
          createdAt: true,
          _count: {
            select: {
              orders: { where: this.scopedOrders(tenantId, storeId) },
            },
          },
          orders: {
            where: this.scopedOrders(tenantId, storeId),
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: {
              id: true,
              orderNumber: true,
              status: true,
              total: true,
              currency: true,
              createdAt: true,
              address: {
                select: {
                  wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true } },
                  communeId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      items: customers.map((customer) => {
        const latestOrder = customer.orders[0] ?? null;
        return {
          id: customer.id,
          name: this.customerName(customer),
          primaryPhone: this.displayPhone(customer.phonePrimary),
          secondaryPhone: this.displayPhone(customer.phoneSecondary),
          orderCount: customer._count.orders,
          customerSince: customer.createdAt,
          latestOrder: latestOrder
            ? {
                id: latestOrder.id,
                reference: latestOrder.orderNumber,
                state: latestOrder.status,
                total: Number(latestOrder.total),
                currency: latestOrder.currency,
                createdAt: latestOrder.createdAt,
              }
            : null,
          location: latestOrder?.address
            ? {
                wilaya: latestOrder.address.wilaya,
                commune: latestOrder.address.communeId,
              }
            : null,
        };
      }),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async detail(tenantId: string, storeId: string, customerId: string) {
    await this.assertStore(tenantId, storeId);
    const orderScope = this.scopedOrders(tenantId, storeId, customerId);
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        tenantId,
        deletedAt: null,
        orders: { some: orderScope },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phonePrimary: true,
        phoneSecondary: true,
        createdAt: true,
      },
    });
    if (!customer) throw new NotFoundException('Customer not found in tenant/store scope');

    const returnEvidence: Prisma.OrderWhereInput[] = [
      { status: OrderStatus.RETURNED },
      { returns: { some: { tenantId, storeId, status: { not: ReturnStatus.CANCELLED } } } },
      { shipments: { some: { tenantId, canonicalStatus: ShipmentStatus.RETURNED } } },
    ];
    const deliveredEvidence: Prisma.OrderWhereInput[] = [
      { status: { in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] } },
      { shipments: { some: { tenantId, canonicalStatus: ShipmentStatus.DELIVERED } } },
    ];

    const [
      totalOrders,
      confirmedOrders,
      confirmationTerminalOrders,
      deliveredOrders,
      returnedOrders,
      cancelledOrders,
      valueAggregate,
      confirmationAttempts,
      settledCodOrders,
      codTerminalOrders,
      addressEvidence,
      duplicateCandidates,
    ] = await Promise.all([
      this.prisma.order.count({ where: orderScope }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          confirmation: { is: { tenantId, storeId, status: ConfirmationStatus.CONFIRMED } },
        },
      }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          confirmation: {
            is: {
              tenantId,
              storeId,
              status: { in: [ConfirmationStatus.CONFIRMED, ConfirmationStatus.REJECTED, ConfirmationStatus.EXPIRED] },
            },
          },
        },
      }),
      this.prisma.order.count({
        where: { ...orderScope, AND: [{ OR: deliveredEvidence }, { NOT: { OR: returnEvidence } }] },
      }),
      this.prisma.order.count({ where: { ...orderScope, OR: returnEvidence } }),
      this.prisma.order.count({
        where: { ...orderScope, status: { in: [OrderStatus.CANCELLED, OrderStatus.FAILED] } },
      }),
      this.prisma.order.aggregate({
        where: orderScope,
        _sum: { total: true },
        _min: { createdAt: true },
        _max: { createdAt: true },
      }),
      this.prisma.confirmationAttempt.count({
        where: {
          tenantId,
          storeId,
          confirmation: { order: { is: { tenantId, storeId, customerId, deletedAt: null } } },
        },
      }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          codSettlement: { is: { tenantId, storeId, status: CodStatus.COD_SETTLED } },
        },
      }),
      this.prisma.order.count({
        where: {
          ...orderScope,
          codSettlement: {
            is: {
              tenantId,
              storeId,
              status: { in: [CodStatus.COD_SETTLED, CodStatus.COD_VOIDED] },
            },
          },
        },
      }),
      this.prisma.order.findMany({
        where: { ...orderScope, address: { isNot: null } },
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          createdAt: true,
          address: {
            select: {
              address: true,
              communeId: true,
              wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true } },
            },
          },
        },
      }),
      this.findDuplicateCandidates(tenantId, storeId, customer),
    ]);

    const deliverySample = deliveredOrders + returnedOrders;
    const deliveryRatio = deliverySample >= MIN_RELIABILITY_SAMPLE
      ? this.ratio(deliveredOrders, deliverySample)
      : null;
    const confirmationRatio = confirmationTerminalOrders >= MIN_RELIABILITY_SAMPLE
      ? this.ratio(confirmedOrders, confirmationTerminalOrders)
      : null;
    const codRatio = codTerminalOrders >= MIN_RELIABILITY_SAMPLE
      ? this.ratio(settledCodOrders, codTerminalOrders)
      : null;

    return {
      identity: {
        id: customer.id,
        name: this.customerName(customer),
        primaryPhone: this.displayPhone(customer.phonePrimary) ?? customer.phonePrimary,
        secondaryPhone: this.displayPhone(customer.phoneSecondary),
        customerSince: customer.createdAt,
      },
      addresses: this.uniqueAddresses(addressEvidence),
      commerce: {
        totalOrders,
        confirmedOrders,
        deliveredOrders,
        returnedOrders,
        cancelledOrders,
        historicalOrderValue: Number(valueAggregate._sum.total ?? 0),
        firstOrderAt: valueAggregate._min.createdAt,
        lastOrderAt: valueAggregate._max.createdAt,
      },
      operations: {
        confirmationAttempts,
        confirmation: {
          terminalSample: confirmationTerminalOrders,
          successRatio: confirmationRatio,
          minimumSample: MIN_RELIABILITY_SAMPLE,
        },
        delivery: {
          terminalSample: deliverySample,
          successRatio: deliveryRatio,
          minimumSample: MIN_RELIABILITY_SAMPLE,
        },
        cod: {
          terminalSample: codTerminalOrders,
          settledCount: settledCodOrders,
          settlementRatio: codRatio,
          minimumSample: MIN_RELIABILITY_SAMPLE,
        },
      },
      duplicateReview: {
        flagged: duplicateCandidates.items.length > 0,
        candidates: duplicateCandidates.items,
        truncated: duplicateCandidates.truncated,
        autoMerge: false,
      },
      notes: null,
      risk: null,
    };
  }

  async orderHistory(
    tenantId: string,
    storeId: string,
    customerId: string,
    query: CustomerOrderHistoryQueryDto,
  ) {
    await this.assertStoreCustomer(tenantId, storeId, customerId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.scopedOrders(tenantId, storeId, customerId);
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          orderNumber: true,
          status: true,
          createdAt: true,
          subtotal: true,
          discountTotal: true,
          shippingCost: true,
          total: true,
          currency: true,
          discountSnapshot: true,
          shippingSnapshot: true,
          items: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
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
          confirmation: { select: { status: true, attemptCount: true, lastAttemptAt: true } },
          fulfillment: { select: { status: true } },
          shipments: {
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: { canonicalStatus: true },
          },
          returns: {
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: { status: true },
          },
          codSettlement: { select: { status: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: orders.map((order) => ({
        id: order.id,
        reference: order.orderNumber,
        createdAt: order.createdAt,
        commerceState: order.status,
        totals: {
          subtotal: Number(order.subtotal),
          discount: Number(order.discountTotal),
          shipping: Number(order.shippingCost),
          total: Number(order.total),
          currency: order.currency,
        },
        commercialSnapshot: {
          discount: this.safeDiscountSnapshot(order.discountSnapshot),
          shipping: this.safeShippingSnapshot(order.shippingSnapshot),
          items: order.items.map((item) => ({
            id: item.id,
            productName: item.productName,
            variantName: item.variantName,
            selectedAttributes: this.safeSelectedAttributes(item.selectedAttributes),
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            lineTotal: Number(item.totalPrice),
            currency: item.currency,
          })),
        },
        confirmation: order.confirmation
          ? {
              state: order.confirmation.status,
              attemptCount: order.confirmation.attemptCount,
              lastAttemptAt: order.confirmation.lastAttemptAt,
            }
          : null,
        fulfillmentState: order.fulfillment?.status ?? null,
        shipmentState: order.shipments[0]?.canonicalStatus ?? null,
        returnState: order.returns[0]?.status ?? null,
        codState: order.codSettlement?.status ?? null,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  private async assertStore(tenantId: string, storeId: string) {
    const store = await this.prisma.store.findFirst({
      where: { id: storeId, tenantId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found in tenant scope');
  }

  private async assertStoreCustomer(tenantId: string, storeId: string, customerId: string) {
    await this.assertStore(tenantId, storeId);
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        tenantId,
        deletedAt: null,
        orders: { some: this.scopedOrders(tenantId, storeId, customerId) },
      },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Customer not found in tenant/store scope');
  }

  private scopedOrders(tenantId: string, storeId: string, customerId?: string): Prisma.OrderWhereInput {
    return {
      tenantId,
      storeId,
      ...(customerId ? { customerId } : {}),
      deletedAt: null,
      status: { not: OrderStatus.DRAFT },
    };
  }

  private orderEvidence(
    tenantId: string,
    storeId: string,
    query: CustomerOperationsQueryDto,
  ): Prisma.OrderWhereInput {
    const createdAt = this.dateRange(query.activityFrom, query.activityTo);
    return {
      ...this.scopedOrders(tenantId, storeId),
      ...(query.wilayaId ? { address: { is: { wilayaId: query.wilayaId } } } : {}),
      ...(createdAt ? { createdAt } : {}),
    };
  }

  private dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
    if (!from && !to) return undefined;
    const gte = from ? new Date(from) : undefined;
    const lte = to ? new Date(to) : undefined;
    if (gte && lte && gte > lte) throw new BadRequestException('activityFrom must not be after activityTo');
    return { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) };
  }

  private searchFilters(search: string): Prisma.CustomerWhereInput[] {
    const trimmed = search.trim();
    const terms = new Set([trimmed]);
    const normalized = this.normalizePhone(trimmed);
    if (normalized) {
      terms.add(normalized.e164);
      terms.add(normalized.national);
      terms.add(normalized.national.slice(1));
    }
    const phoneFilters = [...terms].flatMap((term) => [
      { phonePrimary: { contains: term, mode: Prisma.QueryMode.insensitive } },
      { phoneSecondary: { contains: term, mode: Prisma.QueryMode.insensitive } },
    ] as Prisma.CustomerWhereInput[]);
    return [
      { firstName: { contains: trimmed, mode: Prisma.QueryMode.insensitive } },
      { lastName: { contains: trimmed, mode: Prisma.QueryMode.insensitive } },
      ...phoneFilters,
    ];
  }

  private async findDuplicateCandidates(
    tenantId: string,
    storeId: string,
    customer: { id: string; firstName: string; lastName: string | null; phonePrimary: string; phoneSecondary: string | null },
  ) {
    const ownPhones = this.normalizedPhoneSet([customer.phonePrimary, customer.phoneSecondary]);
    if (!ownPhones.size) return { items: [], truncated: false };
    const suffixes = [...ownPhones].map((phone) => phone.slice(-9));
    const candidates = await this.prisma.customer.findMany({
      where: {
        tenantId,
        id: { not: customer.id },
        deletedAt: null,
        orders: { some: this.scopedOrders(tenantId, storeId) },
        OR: suffixes.flatMap((suffix) => [
          { phonePrimary: { contains: suffix } },
          { phoneSecondary: { contains: suffix } },
        ]),
      },
      take: MAX_DUPLICATE_CANDIDATES + 1,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, firstName: true, lastName: true, phonePrimary: true, phoneSecondary: true },
    });
    const matching = candidates.filter((candidate) => {
      const candidatePhones = this.normalizedPhoneSet([candidate.phonePrimary, candidate.phoneSecondary]);
      return [...candidatePhones].some((phone) => ownPhones.has(phone));
    });
    return {
      items: matching.slice(0, MAX_DUPLICATE_CANDIDATES).map((candidate) => ({
        id: candidate.id,
        name: this.customerName(candidate),
        phoneEnding: this.maskedPhoneEnding(candidate.phonePrimary),
        reason: 'NORMALIZED_PHONE_OVERLAP',
      })),
      truncated: matching.length > MAX_DUPLICATE_CANDIDATES,
    };
  }

  private normalizedPhoneSet(phones: Array<string | null>): Set<string> {
    const values = new Set<string>();
    for (const phone of phones) {
      const normalized = phone ? this.normalizePhone(phone) : null;
      if (normalized) values.add(normalized.e164);
    }
    return values;
  }

  private normalizePhone(phone: string): PhoneEvidence | null {
    try {
      return this.algeriaCommercePack.normalizePhone(phone);
    } catch {
      return null;
    }
  }

  private customerName(customer: { firstName: string; lastName: string | null }): string {
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ');
  }

  private maskedPhoneEnding(phone: string): string {
    const normalized = this.normalizePhone(phone)?.e164 ?? phone;
    return `••••${normalized.slice(-4)}`;
  }

  private displayPhone(phone: string | null): string | null {
    if (!phone) return null;
    return this.normalizePhone(phone)?.e164 ?? phone;
  }

  private ratio(success: number, sample: number): number {
    return Number(((success / sample) * 100).toFixed(2));
  }

  private uniqueAddresses(rows: Array<{
    createdAt: Date;
    address: null | {
      address: string;
      communeId: string | null;
      wilaya: { id: string; code: number; nameAr: string; nameFr: string };
    };
  }>) {
    const seen = new Set<string>();
    const addresses = [];
    for (const row of rows) {
      if (!row.address) continue;
      const key = `${row.address.wilaya.id}|${row.address.communeId ?? ''}|${row.address.address.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      addresses.push({
        address: row.address.address,
        commune: row.address.communeId,
        wilaya: row.address.wilaya,
        lastUsedAt: row.createdAt,
      });
      if (addresses.length === 5) break;
    }
    return addresses;
  }

  private safeSelectedAttributes(value: Prisma.JsonValue): Array<{
    attributeId: string;
    attributeName: string;
    valueId: string;
    value: string;
  }> {
    if (!Array.isArray(value)) return [];
    return value.slice(0, 50).flatMap((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
      const candidate = entry as Record<string, unknown>;
      if (typeof candidate.attributeId !== 'string'
        || typeof candidate.attributeName !== 'string'
        || typeof candidate.valueId !== 'string'
        || typeof candidate.value !== 'string') return [];
      return [{
        attributeId: candidate.attributeId,
        attributeName: candidate.attributeName,
        valueId: candidate.valueId,
        value: candidate.value,
      }];
    });
  }

  private safeDiscountSnapshot(value: Prisma.JsonValue): null | {
    version: 1;
    couponId: string | null;
    code: string | null;
    type: string | null;
    configuredValue: string | null;
    appliedAmount: string;
    freeShippingApplied: boolean;
  } {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const candidate = value as Record<string, unknown>;
    if (candidate.version !== 1
      || typeof candidate.appliedAmount !== 'string'
      || typeof candidate.freeShippingApplied !== 'boolean') return null;
    const safeNullableString = (input: unknown) => typeof input === 'string' ? input : null;
    return {
      version: 1,
      couponId: safeNullableString(candidate.couponId),
      code: safeNullableString(candidate.code),
      type: safeNullableString(candidate.type),
      configuredValue: safeNullableString(candidate.configuredValue),
      appliedAmount: candidate.appliedAmount,
      freeShippingApplied: candidate.freeShippingApplied,
    };
  }

  private safeShippingSnapshot(value: Prisma.JsonValue) {
    const snapshot = readShippingSnapshot(value);
    if (!snapshot) return null;
    return {
      version: 1 as const,
      deliveryMode: snapshot.deliveryMode,
      amount: snapshot.amount,
      currency: snapshot.currency,
      wilayaId: snapshot.wilayaId,
      wilayaCode: snapshot.wilayaCode,
      commune: snapshot.commune,
      storeShippingProviderId: snapshot.storeShippingProviderId,
      explicitFreeShipping: snapshot.explicitFreeShipping,
      freeShippingSource: snapshot.freeShippingSource,
      quoteFingerprint: snapshot.quoteFingerprint,
      lines: snapshot.lines.slice(0, 100).map((line) => ({
        productId: line.productId,
        productVariantId: line.productVariantId,
        ruleId: line.ruleId,
        amount: line.amount,
        explicitFreeShipping: line.explicitFreeShipping,
      })),
    };
  }
}
