import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfirmationStatus, DeliveryType } from '@prisma/client';
import { Permissions } from '@amos/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AlgeriaCommercePackService } from '../algeria-commerce-pack/algeria-commerce-pack.service';
import { AlgeriaDeliveryMode } from '../algeria-commerce-pack/algeria-commerce-pack.types';
import { OperationalStateTransitionsService } from '../operational-states/operational-state-transitions.service';
import {
  AddConfirmationNoteDto,
  AssignConfirmationDto,
  ConfirmationQueueQueryDto,
  RecordConfirmationAttemptDto,
  TransitionConfirmationDto,
} from './dto/confirmation-center.dto';
import { ConfirmationAttemptChannel, ConfirmationAttemptOutcome } from './confirmation-center.types';

type Scope = { tenantId: string; storeId: string; userId: string; membershipId: string };

@Injectable()
export class ConfirmationCenterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transitions: OperationalStateTransitionsService,
    private readonly audit: AuditService,
    private readonly algeriaPack: AlgeriaCommercePackService,
  ) {}

  private safeText(value: string | undefined, max: number): string | undefined {
    if (value === undefined) return undefined;
    const normalized = value.trim();
    if (!normalized) return undefined;
    if (normalized.length > max || /[<>\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(normalized)) {
      throw new BadRequestException('Operational text is invalid');
    }
    return normalized;
  }

  private includeWorkItem(includeAttempts = false): any {
    return {
      confirmation: {
        include: {
          attempts: {
            orderBy: { occurredAt: 'desc' },
            ...(includeAttempts ? {} : { take: 1 }),
            select: {
              id: true, outcome: true, channel: true, notes: true,
              actorId: true, occurredAt: true,
            },
          },
        },
      },
      customer: { select: { id: true, firstName: true, lastName: true, phonePrimary: true, phoneSecondary: true } },
      address: {
        include: { wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true } } },
      },
      items: {
        select: { productId: true, productVariantId: true, productName: true, variantName: true, quantity: true, unitPrice: true, totalPrice: true, currency: true },
      },
      assignee: { select: { id: true, user: { select: { id: true, firstName: true, lastName: true } } } },
      notes: {
        orderBy: { createdAt: 'asc' }, take: 50,
        select: { id: true, content: true, membershipId: true, createdAt: true },
      },
    };
  }

  private workItem(order: any, detailed = false) {
    const address = order.address;
    const primaryPhone = address?.customerPhone || order.customer?.phonePrimary || null;
    const secondaryPhone = address?.customerPhone2 || order.customer?.phoneSecondary || null;
    const customerName = address?.customerName || [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ') || null;
    const attempts = order.confirmation?.attempts || [];
    const lastAttempt = attempts[0] || null;
    const deliveryMode = order.deliveryType === DeliveryType.OFFICE
      ? AlgeriaDeliveryMode.STOP_DESK
      : AlgeriaDeliveryMode.HOME;
    const result: any = {
      order: { id: order.id, orderNumber: order.orderNumber, createdAt: order.createdAt, status: order.status },
      confirmationState: order.confirmation?.status || ConfirmationStatus.PENDING,
      customer: { id: order.customer?.id ?? null, name: customerName, phone: primaryPhone, secondaryPhone },
      delivery: {
        wilaya: address?.wilaya || null,
        commune: address?.communeId || null,
        address: address?.address || null,
        mode: deliveryMode,
        customerNote: order.notes?.[0]?.content || null,
      },
      commercial: {
        items: order.items,
        subtotal: order.subtotal,
        shipping: order.shippingCost,
        total: order.total,
        currency: order.currency,
      },
      operational: {
        assignee: order.assignee ? {
          membershipId: order.assignee.id,
          userId: order.assignee.user.id,
          name: `${order.assignee.user.firstName} ${order.assignee.user.lastName}`.trim(),
        } : null,
        attemptCount: order.confirmation?.attemptCount || 0,
        lastAttemptAt: order.confirmation?.lastAttemptAt || null,
        lastAttemptOutcome: lastAttempt?.outcome || null,
        noteSummary: order.notes?.length ? order.notes[order.notes.length - 1].content : null,
      },
    };
    if (detailed) {
      result.attempts = attempts;
      result.notes = order.notes || [];
    }
    return result;
  }

  private scopedWhere(scope: Scope, orderId?: string): any {
    return { id: orderId, tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null };
  }

  private eligibleAssigneeWhere(scope: Scope, assigneeId?: string): any {
    return {
      ...(assigneeId ? { id: assigneeId } : {}),
      tenantId: scope.tenantId,
      isActive: true,
      user: { isActive: true, deletedAt: null },
      OR: [
        {
          roles: {
            some: {
              role: {
                name: { equals: 'Owner', mode: 'insensitive' },
                tenantId: null,
                isSystem: true,
              },
            },
          },
        },
        {
          AND: [
            { storeAccess: { some: { storeId: scope.storeId } } },
            {
              roles: {
                some: {
                  role: {
                    OR: [
                      { tenantId: scope.tenantId },
                      { tenantId: null, isSystem: true },
                    ],
                    permissions: {
                      some: { permissionId: Permissions.CONFIRMATION_DETAIL_READ },
                    },
                  },
                },
              },
            },
            {
              roles: {
                some: {
                  role: {
                    OR: [
                      { tenantId: scope.tenantId },
                      { tenantId: null, isSystem: true },
                    ],
                    permissions: {
                      some: { permissionId: Permissions.CONFIRMATION_ATTEMPT_CREATE },
                    },
                  },
                },
              },
            },
          ],
        },
      ],
    };
  }

  async listAssignees(scope: Scope) {
    const memberships = await this.prisma.tenantMembership.findMany({
      where: this.eligibleAssigneeWhere(scope),
      orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
      take: 100,
      select: {
        id: true,
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return memberships.map((membership) => ({
      membershipId: membership.id,
      userId: membership.user.id,
      name: `${membership.user.firstName} ${membership.user.lastName}`.trim(),
    }));
  }

  async list(scope: Scope, query: ConfirmationQueueQueryDto) {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 20, 100);
    const where: any = this.scopedWhere(scope);
    delete where.id;
    if (query.state === ConfirmationStatus.PENDING) {
      where.OR = [{ confirmation: { is: null } }, { confirmation: { is: { status: ConfirmationStatus.PENDING } } }];
    } else if (query.state) {
      where.confirmation = { is: { status: query.state } };
    }
    if (query.wilayaId) where.address = { is: { wilayaId: query.wilayaId } };
    if (query.assigneeId) where.assigneeId = query.assigneeId;
    if (query.unassigned) where.assigneeId = null;
    if (query.createdFrom || query.createdTo) {
      where.createdAt = {
        ...(query.createdFrom ? { gte: new Date(query.createdFrom) } : {}),
        ...(query.createdTo ? { lte: new Date(query.createdTo) } : {}),
      };
    }
    if (query.attemptOutcome) {
      where.confirmation = {
        ...(where.confirmation || {}),
        is: { ...(where.confirmation?.is || {}), attempts: { some: { outcome: query.attemptOutcome } } },
      };
    }
    if (query.search?.trim()) {
      const search = query.search.trim();
      let normalizedPhone: string | undefined;
      try { normalizedPhone = this.algeriaPack.normalizePhone(search).e164; } catch { normalizedPhone = undefined; }
      const searchConditions: any[] = [{ orderNumber: { contains: search, mode: 'insensitive' } }];
      if (normalizedPhone) {
        searchConditions.push(
          { address: { is: { customerPhone: normalizedPhone } } },
          { customer: { is: { phonePrimary: normalizedPhone } } },
        );
      }
      where.AND = [...(where.AND || []), { OR: searchConditions }];
    }
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where, include: this.includeWorkItem(),
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: orders.map((order: any) => this.workItem(order)), meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async detail(scope: Scope, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: this.scopedWhere(scope, orderId),
      include: this.includeWorkItem(true),
    });
    if (!order) throw new NotFoundException('Confirmation work item not found');
    return this.workItem(order, true);
  }

  async assign(scope: Scope, orderId: string, dto: AssignConfirmationDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: this.scopedWhere(scope, orderId), select: { id: true, assigneeId: true } });
      if (!order) throw new NotFoundException('Confirmation work item not found');
      const assignee = await tx.tenantMembership.findFirst({
        where: this.eligibleAssigneeWhere(scope, dto.assigneeId),
        select: { id: true, user: { select: { id: true, firstName: true, lastName: true } } },
      });
      if (!assignee) throw new BadRequestException('Assignee is not eligible for this store');
      const updated = await tx.order.update({ where: { id: order.id }, data: { assigneeId: assignee.id }, select: { id: true, assigneeId: true } });
      return { before: order, after: updated, assignee };
    });
    await this.audit.logAction({
      tenantId: scope.tenantId, storeId: scope.storeId, userId: scope.userId,
      membershipId: scope.membershipId, module: 'ConfirmationCenter', action: 'confirmation.assign',
      entityType: 'Order', entityId: orderId, before: result.before, after: result.after,
    });
    return { orderId, assignee: result.assignee };
  }

  async recordAttempt(scope: Scope, orderId: string, dto: RecordConfirmationAttemptDto) {
    if (!Object.values(ConfirmationAttemptOutcome).includes(dto.outcome)) {
      throw new BadRequestException('Invalid confirmation attempt outcome');
    }
    const notes = this.safeText(dto.notes, 500);
    const attempt = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: this.scopedWhere(scope, orderId), select: { id: true } });
      if (!order) throw new NotFoundException('Confirmation work item not found');
      let confirmation = await tx.orderConfirmation.findUnique({ where: { orderId } });
      if (!confirmation) {
        confirmation = await tx.orderConfirmation.create({ data: { tenantId: scope.tenantId, storeId: scope.storeId, orderId } });
      }
      const occurredAt = new Date();
      const created = await tx.confirmationAttempt.create({
        data: {
          tenantId: scope.tenantId, storeId: scope.storeId, confirmationId: confirmation.id,
          outcome: dto.outcome, channel: dto.channel || ConfirmationAttemptChannel.PHONE,
          notes, actorId: scope.userId, occurredAt,
        },
      });
      await tx.orderConfirmation.update({
        where: { id: confirmation.id },
        data: { attemptCount: { increment: 1 }, lastAttemptAt: occurredAt },
      });
      return created;
    });
    await this.audit.logAction({
      tenantId: scope.tenantId, storeId: scope.storeId, userId: scope.userId,
      membershipId: scope.membershipId, module: 'ConfirmationCenter', action: 'confirmation.attempt.record',
      entityType: 'Order', entityId: orderId,
      metadata: { attemptId: attempt.id, outcome: attempt.outcome, channel: attempt.channel },
    });
    return attempt;
  }

  async transition(scope: Scope, orderId: string, dto: TransitionConfirmationDto) {
    await this.assertOrder(scope, orderId);
    return this.transitions.transitionConfirmation({
      tenantId: scope.tenantId, storeId: scope.storeId, actorId: scope.userId,
      orderId, to: dto.to,
      channel: ConfirmationAttemptChannel.MANUAL,
      notes: this.safeText(dto.notes, 500),
      reason: this.safeText(dto.reason, 250),
    });
  }

  async addNote(scope: Scope, orderId: string, dto: AddConfirmationNoteDto) {
    const content = this.safeText(dto.content, 1000);
    if (!content) throw new BadRequestException('Note content is required');
    await this.assertOrder(scope, orderId);
    const note = await this.prisma.orderNote.create({
      data: { tenantId: scope.tenantId, orderId, membershipId: scope.membershipId, content },
      select: { id: true, content: true, membershipId: true, createdAt: true },
    });
    await this.audit.logAction({
      tenantId: scope.tenantId, storeId: scope.storeId, userId: scope.userId,
      membershipId: scope.membershipId, module: 'ConfirmationCenter', action: 'confirmation.note.add',
      entityType: 'Order', entityId: orderId, metadata: { noteId: note.id },
    });
    return note;
  }

  private async assertOrder(scope: Scope, orderId: string): Promise<void> {
    const order = await this.prisma.order.findFirst({ where: this.scopedWhere(scope, orderId), select: { id: true } });
    if (!order) throw new NotFoundException('Confirmation work item not found');
  }
}
