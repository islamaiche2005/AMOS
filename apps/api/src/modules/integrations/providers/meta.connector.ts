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
  private static readonly PROVIDER = 'meta';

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

    for (const _credential of context.credentials) {
      const campaign = await this.prisma.marketingCampaign.upsert({
        where: {
          tenantId_provider_providerEntityId: {
            tenantId: context.tenantId,
            provider: MetaConnector.PROVIDER,
            providerEntityId: 'meta_camp_123',
          },
        },
        create: {
          tenantId: context.tenantId,
          provider: MetaConnector.PROVIDER,
          providerEntityId: 'meta_camp_123',
          name: 'Summer Sale 2026',
          status: 'ACTIVE',
        },
        update: {},
      });
      this.assertTenantOwnership(context.tenantId, campaign, 'campaign');
      syncedRecords++;

      const adset = await this.prisma.marketingAdSet.upsert({
        where: {
          tenantId_provider_providerEntityId: {
            tenantId: context.tenantId,
            provider: MetaConnector.PROVIDER,
            providerEntityId: 'meta_adset_123',
          },
        },
        create: {
          tenantId: context.tenantId,
          campaignId: campaign.id,
          provider: MetaConnector.PROVIDER,
          providerEntityId: 'meta_adset_123',
          name: 'Broad Audience',
          status: 'ACTIVE',
        },
        update: { campaignId: campaign.id },
      });
      this.assertTenantOwnership(context.tenantId, adset, 'ad set');
      syncedRecords++;

      const ad = await this.prisma.marketingAd.upsert({
        where: {
          tenantId_provider_providerEntityId: {
            tenantId: context.tenantId,
            provider: MetaConnector.PROVIDER,
            providerEntityId: 'meta_ad_123',
          },
        },
        create: {
          tenantId: context.tenantId,
          adSetId: adset.id,
          provider: MetaConnector.PROVIDER,
          providerEntityId: 'meta_ad_123',
          name: 'Video Ad 1',
          status: 'ACTIVE',
        },
        update: { adSetId: adset.id },
      });
      this.assertTenantOwnership(context.tenantId, ad, 'ad');
      syncedRecords++;

      // Mock daily spend
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);

      await this.prisma.marketingSpend.upsert({
        where: {
          tenantId_adId_date: {
            tenantId: context.tenantId,
            adId: ad.id,
            date: today,
          },
        },
        create: {
          tenantId: context.tenantId,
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

  private assertTenantOwnership(
    expectedTenantId: string,
    record: { tenantId: string | null },
    entityName: string,
  ): void {
    if (record.tenantId !== expectedTenantId) {
      throw new Error(`Cross-tenant marketing ${entityName} relation rejected`);
    }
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
