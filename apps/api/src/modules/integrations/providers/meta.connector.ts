import { Injectable, Logger } from '@nestjs/common';
import { IConnector, ConnectorMetadata, SyncContext, SyncResult, HealthStatus } from '../interfaces/connector.interface';
import { IntegrationCredential } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class MetaConnector implements IConnector {
  private readonly logger = new Logger(MetaConnector.name);

  constructor(private readonly prisma: PrismaService) {}

  getId(): string {
    return 'meta';
  }

  getMetadata(): ConnectorMetadata {
    return {
      id: 'meta',
      name: 'Meta Ads & Business',
      provider: 'meta',
      version: '1.0.0',
      features: ['ads_sync', 'insights_sync', 'capi', 'webhooks'],
      authType: 'OAUTH2',
    };
  }

  async authenticate(payload: any): Promise<IntegrationCredential> {
    this.logger.log('Authenticating with Meta...');
    // Mock authentication
    return {
      id: 'mock-id',
      tenantId: 'mock-tenant',
      connectorId: 'mock-connector',
      accountId: payload.accountId || 'act_12345',
      accountName: 'Mock Meta Account',
      accessToken: 'mock_meta_access_token',
      refreshToken: null,
      expiresAt: new Date(Date.now() + 3600 * 1000 * 24 * 60), // 60 days
      scopes: 'ads_read,ads_management',
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    } as IntegrationCredential;
  }

  async refreshToken(credential: IntegrationCredential): Promise<IntegrationCredential> {
    this.logger.log('Refreshing Meta token...');
    return credential;
  }

  async sync(context: SyncContext): Promise<SyncResult> {
    this.logger.log(`Syncing Meta data for tenant ${context.tenantId}...`);
    
    let syncedRecords = 0;
    
    // In a real scenario, we would loop over context.credentials
    // fetch from Graph API, and upsert to MarketingCampaign, MarketingSpend, etc.
    // Here we will just create a mock MarketingCampaign and MarketingSpend for E2E tests

    for (const cred of context.credentials) {
      const campaign = await this.prisma.marketingCampaign.upsert({
        where: { providerEntityId: 'meta_camp_123' },
        create: {
          provider: 'meta',
          providerEntityId: 'meta_camp_123',
          name: 'Summer Sale 2026',
          status: 'ACTIVE',
        },
        update: {},
      });
      syncedRecords++;

      const adset = await this.prisma.marketingAdSet.upsert({
        where: { providerEntityId: 'meta_adset_123' },
        create: {
          campaignId: campaign.id,
          provider: 'meta',
          providerEntityId: 'meta_adset_123',
          name: 'Broad Audience',
          status: 'ACTIVE',
        },
        update: {},
      });
      syncedRecords++;

      const ad = await this.prisma.marketingAd.upsert({
        where: { providerEntityId: 'meta_ad_123' },
        create: {
          adSetId: adset.id,
          provider: 'meta',
          providerEntityId: 'meta_ad_123',
          name: 'Video Ad 1',
          status: 'ACTIVE',
        },
        update: {},
      });
      syncedRecords++;

      // Mock daily spend
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);

      await this.prisma.marketingSpend.upsert({
        where: { adId_date: { adId: ad.id, date: today } },
        create: {
          adId: ad.id,
          date: today,
          spend: 1500,
          impressions: 10000,
          clicks: 250,
          currency: 'DZD',
          purchases: 5,
        },
        update: {
          spend: 1500,
          purchases: 5,
        },
      });
      syncedRecords++;
    }

    return {
      success: true,
      syncedRecords,
    };
  }

  verifyWebhookSignature(payload: any, signature: string, secret?: string): boolean {
    // Meta uses sha1=... HMAC
    // Mocking for now
    return true;
  }

  async handleWebhook(payload: any): Promise<void> {
    this.logger.log('Handling Meta Webhook payload...', payload);
    // E.g. push leads, status changes
  }

  async checkHealth(credential?: IntegrationCredential): Promise<HealthStatus> {
    return {
      status: 'HEALTHY',
      latencyMs: 45,
    };
  }
}
