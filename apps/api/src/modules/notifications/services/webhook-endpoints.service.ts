import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CreateWebhookDto, UpdateWebhookDto } from '../dto/webhook.dto';
import { User } from '@prisma/client';
import { randomBytes } from 'crypto';

@Injectable()
export class WebhookEndpointsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(tenantId: string, dto: CreateWebhookDto, currentUser: User) {
    const endpoint = await this.prisma.webhookEndpoint.create({
      data: {
        tenantId,
        url: dto.url,
        description: dto.description,
        secret: dto.secret || randomBytes(24).toString('hex'),
        events: dto.events,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Create',
      entityType: 'WebhookEndpoint',
      entityId: endpoint.id,
      after: endpoint,
    });

    return endpoint;
  }

  async findAll(tenantId: string) {
    return this.prisma.webhookEndpoint.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!endpoint) throw new NotFoundException('Webhook not found');
    return endpoint;
  }

  async update(tenantId: string, id: string, dto: UpdateWebhookDto, currentUser: User) {
    const existing = await this.findOne(tenantId, id);

    const updated = await this.prisma.webhookEndpoint.update({
      where: { id },
      data: {
        url: dto.url,
        description: dto.description,
        secret: dto.secret,
        events: dto.events,
        isActive: dto.isActive,
      },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Update',
      entityType: 'WebhookEndpoint',
      entityId: updated.id,
      before: existing,
      after: updated,
    });

    return updated;
  }

  async remove(tenantId: string, id: string, currentUser: User) {
    const existing = await this.findOne(tenantId, id);
    
    const deleted = await this.prisma.webhookEndpoint.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Delete',
      entityType: 'WebhookEndpoint',
      entityId: id,
      before: existing,
      after: deleted,
    });

    return { success: true };
  }

  async getDeliveryHistory(tenantId: string, endpointId: string) {
    // Make sure endpoint belongs to tenant
    await this.findOne(tenantId, endpointId);
    
    return this.prisma.webhookDelivery.findMany({
      where: { webhookEndpointId: endpointId },
      orderBy: { createdAt: 'desc' },
      take: 50, // simple pagination for phase 16
    });
  }
}
