import { Injectable, NotFoundException } from '@nestjs/common';
import { User, WebhookEndpoint } from '@prisma/client';
import { randomBytes } from 'crypto';
import { OutboundUrlPolicyService } from '../../../common/security/outbound-url-policy.service';
import { EncryptionService } from '../../../common/crypto/encryption.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CreateWebhookDto, UpdateWebhookDto } from '../dto/webhook.dto';

type SafeWebhookEndpoint = Omit<WebhookEndpoint, 'secret'>;

@Injectable()
export class WebhookEndpointsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly urlPolicy: OutboundUrlPolicyService,
    private readonly encryption: EncryptionService,
  ) {}

  async create(tenantId: string, dto: CreateWebhookDto, currentUser: User): Promise<SafeWebhookEndpoint> {
    const endpoint = await this.prisma.webhookEndpoint.create({
      data: {
        tenantId,
        url: this.urlPolicy.assertSafe(dto.url),
        description: dto.description,
        secret: this.encryption.encrypt(dto.secret || randomBytes(24).toString('hex')),
        events: dto.events,
        isActive: dto.isActive ?? true,
      },
    });
    const safeEndpoint = this.toSafeEndpoint(endpoint);
    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Create',
      entityType: 'WebhookEndpoint',
      entityId: endpoint.id,
      after: safeEndpoint,
    });
    return safeEndpoint;
  }

  async findAll(tenantId: string): Promise<SafeWebhookEndpoint[]> {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return endpoints.map((endpoint) => this.toSafeEndpoint(endpoint));
  }

  async findOne(tenantId: string, id: string): Promise<SafeWebhookEndpoint> {
    return this.toSafeEndpoint(await this.findOwnedRecord(tenantId, id));
  }

  async update(tenantId: string, id: string, dto: UpdateWebhookDto, currentUser: User): Promise<SafeWebhookEndpoint> {
    const existing = await this.findOwnedRecord(tenantId, id);
    const updated = await this.prisma.webhookEndpoint.update({
      where: { id: existing.id },
      data: {
        url: dto.url ? this.urlPolicy.assertSafe(dto.url) : undefined,
        description: dto.description,
        secret: dto.secret === undefined ? undefined : this.encryption.encrypt(dto.secret),
        events: dto.events,
        isActive: dto.isActive,
      },
    });
    const safeExisting = this.toSafeEndpoint(existing);
    const safeUpdated = this.toSafeEndpoint(updated);
    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Update',
      entityType: 'WebhookEndpoint',
      entityId: updated.id,
      before: safeExisting,
      after: safeUpdated,
    });
    return safeUpdated;
  }

  async remove(tenantId: string, id: string, currentUser: User) {
    const existing = await this.findOwnedRecord(tenantId, id);
    const deleted = await this.prisma.webhookEndpoint.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.auditService.logAction({
      tenantId,
      userId: currentUser.id,
      module: 'Notifications',
      action: 'Webhook.Delete',
      entityType: 'WebhookEndpoint',
      entityId: id,
      before: this.toSafeEndpoint(existing),
      after: this.toSafeEndpoint(deleted),
    });
    return { success: true };
  }

  async getDeliveryHistory(tenantId: string, endpointId: string) {
    await this.findOwnedRecord(tenantId, endpointId);
    return this.prisma.webhookDelivery.findMany({
      where: { webhookEndpointId: endpointId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  private async findOwnedRecord(tenantId: string, id: string): Promise<WebhookEndpoint> {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!endpoint) throw new NotFoundException('Webhook not found');
    return endpoint;
  }

  private toSafeEndpoint(endpoint: WebhookEndpoint): SafeWebhookEndpoint {
    const { secret: _secret, ...safe } = endpoint;
    return safe;
  }
}
