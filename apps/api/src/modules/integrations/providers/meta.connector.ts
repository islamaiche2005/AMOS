import { Injectable, Logger } from '@nestjs/common';
import {
  IConnector,
  ConnectorMetadata,
  SyncContext,
  SyncResult,
  HealthStatus,
  ConnectorAuthenticationResult,
  ConnectorCredential,
  ConnectorTokenRefreshResult,
} from '../interfaces/connector.interface';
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

  async authenticate(payload: unknown): Promise<ConnectorAuthenticationResult> {
    this.logger.log('Authenticating with Meta...');
    const input = (payload ?? {}) as Record<string, unknown>;
    // Mock authentication
    return {
      accountId: typeof input.accountId === 'string' ? input.accountId : 'act_12345',
      accountName: 'Mock Meta Account',
      accessToken: 'mock_meta_access_token',
      refreshToken: null,
      expiresAt: new Date(Date.now() + 3600 * 1000 * 24 * 60), // 60 days
      scopes: 'ads_read,ads_management',
      metadata: {},
    };
  }

  async refreshToken(credential: ConnectorCredential): Promise<ConnectorTokenRefreshResult> {
    this.logger.log('Refreshing Meta token...');
    return {
      accessToken: credential.accessToken,
      refreshToken: credential.refreshToken,
      expiresAt: credential.expiresAt,
      scopes: credential.scopes,
    };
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

  verifyWebhookSignature(_payload: unknown, _signature: string, _secret?: string): boolean {
    // Provider contract and trusted secret resolution are not yet implemented.
    return false;
  }

  async handleWebhook(_payload: unknown): Promise<void> {
    throw new Error('Meta webhooks are unavailable until signature verification is implemented');
  }

  async checkHealth(_credential?: ConnectorCredential): Promise<HealthStatus> {
    return {
      status: 'HEALTHY',
      latencyMs: 45,
    };
  }
}
