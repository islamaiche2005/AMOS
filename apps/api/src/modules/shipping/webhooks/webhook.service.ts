import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { EncryptionService } from '../../../common/crypto/encryption.service';
import { sanitizeSensitiveData } from '../../../common/security/sensitive-data-sanitizer';
import { PrismaService } from '../../../prisma/prisma.service';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';
import { ShippingProviderRegistry } from '../shipping-provider.registry';
import { ShipmentHandoffService } from '../shipment-handoff.service';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ShippingProviderRegistry,
    private readonly handoffService: ShipmentHandoffService,
    private readonly encryptionService: EncryptionService,
  ) {}

  async processWebhook(
    providerId: string,
    accountId: string,
    payload: Record<string, any>,
    signature: string,
  ) {
    if (!accountId || !signature) {
      throw new BadRequestException('Webhook account identifier and signature are required');
    }

    const providerCode = providerId.toUpperCase();
    const account = await this.prisma.courierAccount.findFirst({
      where: {
        id: accountId,
        enabled: true,
        provider: { code: providerCode },
      },
      include: { provider: true, warehouse: true },
    });
    if (!account) {
      throw new NotFoundException('Webhook provider account could not be resolved');
    }
    if (!account.warehouseId || !account.warehouse?.storeId) {
      throw new ForbiddenException('Webhook account has no authoritative Store scope');
    }
    const storeId = account.warehouse.storeId;

    this.registry.assertCapability(providerCode, 'WEBHOOKS');
    const provider = this.registry.getProvider(providerCode);
    const externalCorrelation = payload.id || payload.webhook_id || payload.tracking_number ||
      createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const correlationId = createHash('sha256')
      .update(`${account.id}:${externalCorrelation}`)
      .digest('hex');

    const existingLog = await this.prisma.webhookDeliveryLog.findFirst({
      where: { accountId: account.id, correlationId },
    });
    if (existingLog) return { processed: true, idempotent: true };

    let config: Record<string, string>;
    try {
      config = JSON.parse(this.encryptionService.decrypt(account.apiCredentials));
    } catch {
      throw new ForbiddenException('Webhook verification is unavailable for this account');
    }

    const context: ShippingProviderContext = {
      tenantId: account.tenantId,
      environment: 'PRODUCTION',
      configuration: {
        isProduction: true,
        apiKey: config.apiKey,
        apiSecret: config.apiSecret,
      },
      credentials: config,
    };

    const isValid = await provider.verifyWebhookSignature(context, payload, signature);
    const safePayload = this.toSafeLogPayload(payload);
    if (!isValid) {
      await this.prisma.webhookDeliveryLog.create({
        data: {
          providerId: account.providerId,
          accountId: account.id,
          externalEventId: this.safeIdentifier(payload.id),
          eventType: this.safeIdentifier(payload.status) ?? 'unknown',
          payload: safePayload,
          signature: null,
          correlationId,
          processed: false,
        },
      });
      throw new ForbiddenException('Invalid webhook signature');
    }

    const trackingNumber = payload.tracking_number || payload.trackingNumber || payload.id;
    if (trackingNumber) {
      const shipment = await this.prisma.shipment.findFirst({
        where: {
          tenantId: account.tenantId,
          courierAccountId: account.id,
          providerId: account.providerId,
          warehouseId: account.warehouseId,
          order: {
            tenantId: account.tenantId,
            storeId,
            deletedAt: null,
          },
          packages: { some: { trackingNumber } },
        },
      });
      if (shipment) {
        await this.handoffService.sync(
          {
            tenantId: account.tenantId,
            storeId,
            actorId: 'SYSTEM_WEBHOOK',
          },
          shipment.id,
        );
      } else {
        this.logger.warn('Webhook received for an unknown account-scoped tracking number');
      }
    }

    await this.prisma.webhookDeliveryLog.create({
      data: {
        providerId: account.providerId,
        accountId: account.id,
        externalEventId: this.safeIdentifier(payload.id),
        eventType: this.safeIdentifier(payload.status) ?? 'unknown',
        payload: safePayload,
        signature: null,
        correlationId,
        processed: true,
        processedAt: new Date(),
      },
    });
    return { processed: true, idempotent: false };
  }

  private toSafeLogPayload(payload: Record<string, any>): Prisma.InputJsonObject {
    return sanitizeSensitiveData({
      externalEventId: this.safeIdentifier(payload.id ?? payload.webhook_id),
      eventType: this.safeIdentifier(payload.status ?? payload.event_type) ?? 'unknown',
    }) as Prisma.InputJsonObject;
  }

  private safeIdentifier(value: unknown): string | null {
    return typeof value === 'string' && value.length <= 128 && /^[A-Za-z0-9._:-]+$/.test(value)
      ? value
      : null;
  }
}
