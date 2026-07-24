import { Injectable, Logger, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ShippingProviderRegistry } from '../shipping-provider.registry';
import { ShipmentsService } from '../shipments.service';
import { EncryptionService } from '../../../common/crypto/encryption.service';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ShippingProviderRegistry,
    private readonly shipmentsService: ShipmentsService,
    private readonly encryptionService: EncryptionService,
  ) {}

  async processWebhook(providerId: string, payload: any, signature: string) {
    // 1. Idempotency Check
    // Extract a correlation ID or fallback to hashing the payload if the provider doesn't send a unique ID
    const correlationId = payload.id || payload.webhook_id || payload.tracking_number || require('crypto').createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    
    const existingLog = await this.prisma.webhookDeliveryLog.findFirst({
      where: {
        providerId: providerId.toUpperCase(),
        correlationId
      }
    });

    if (existingLog) {
      this.logger.log(`Webhook already processed [Idempotent]: ${correlationId}`);
      return { processed: true, idempotent: true };
    }

    // 2. Fetch Provider & Context
    const providerCode = providerId.toUpperCase();
    const provider = this.registry.getProvider(providerCode);

    // We need the CourierAccount to verify the signature (API Secret/Key)
    const dbProvider = await this.prisma.shipmentProvider.findUnique({
      where: { code: providerCode },
      include: { accounts: true }
    });

    if (!dbProvider || dbProvider.accounts.length === 0) {
      throw new NotFoundException(`No active courier accounts found for provider: ${providerCode}`);
    }

    // For webhooks, we usually check against the primary account or all accounts
    const account = dbProvider.accounts[0];
    let config: Record<string, string> = {};
    try {
      config = JSON.parse(this.encryptionService.decrypt(account.apiCredentials));
    } catch(e) {}

    const context: ShippingProviderContext = {
      tenantId: account.tenantId,
      environment: 'PRODUCTION',
      configuration: {
        isProduction: true,
        apiKey: config['apiKey'],
        apiSecret: config['apiSecret'],
      },
      credentials: config,
    };

    // 3. Verify Signature
    const isValid = await provider.verifyWebhookSignature(context, payload, signature);
    if (!isValid) {
      // Still log it for auditing, but fail the request
      await this.prisma.webhookDeliveryLog.create({
        data: {
          providerId: dbProvider.id,
          accountId: account.id,
          externalEventId: payload.id || 'N/A',
          eventType: payload.status || 'unknown',
          payload: payload,
          signature,
          correlationId,
          processed: false,
        }
      });
      throw new ForbiddenException('Invalid webhook signature');
    }

    // 4. Process the webhook (Sync Status)
    const trackingNumber = payload.tracking_number || payload.trackingNumber || payload.id;
    if (trackingNumber) {
      // Find the shipment and update it
      const shipment = await this.prisma.shipment.findFirst({
        where: { packages: { some: { trackingNumber } } }
      });

      if (shipment) {
        // Trigger sync
        await this.shipmentsService.syncShipmentStatus(shipment.tenantId, 'SYSTEM_WEBHOOK', shipment.id);
      } else {
        this.logger.warn(`Webhook received for unknown tracking number: ${trackingNumber}`);
      }
    }

    // 5. Store Success
    await this.prisma.webhookDeliveryLog.create({
      data: {
        providerId: dbProvider.id,
        accountId: account.id,
        externalEventId: payload.id || 'N/A',
        eventType: payload.status || 'unknown',
        payload: payload,
        signature,
        correlationId,
        processed: true,
        processedAt: new Date(),
      }
    });

    return { processed: true, idempotent: false };
  }
}
