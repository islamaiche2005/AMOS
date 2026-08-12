import { MetaConnector } from './meta.connector';
import { SyncContext } from '../interfaces/connector.interface';

type OwnedMarketingRecord = {
  id: string;
  tenantId: string;
  providerEntityId?: string;
  campaignId?: string;
  adSetId?: string;
  adId?: string;
  date?: Date;
};

function createContext(tenantId: string): SyncContext {
  return {
    tenantId,
    connectorId: `connector-${tenantId}`,
    credentials: [
      {
        id: `credential-${tenantId}`,
        tenantId,
        connectorId: `connector-${tenantId}`,
        accessToken: 'test-token',
      },
    ],
  };
}

function createTenantAwarePrismaMock() {
  let sequence = 0;
  const campaigns = new Map<string, OwnedMarketingRecord>();
  const adSets = new Map<string, OwnedMarketingRecord>();
  const ads = new Map<string, OwnedMarketingRecord>();
  const spends = new Map<string, OwnedMarketingRecord>();

  const prisma = {
    marketingCampaign: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const identity = where.tenantId_provider_providerEntityId;
        const key = `${identity.tenantId}:${identity.provider}:${identity.providerEntityId}`;
        if (!campaigns.has(key)) {
          campaigns.set(key, {
            id: `campaign-${++sequence}`,
            tenantId: create.tenantId,
            providerEntityId: create.providerEntityId,
          });
        }
        return campaigns.get(key)!;
      }),
    },
    marketingAdSet: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const identity = where.tenantId_provider_providerEntityId;
        const parent = [...campaigns.values()].find((record) => record.id === create.campaignId);
        if (!parent || parent.tenantId !== create.tenantId) {
          throw new Error('Cross-tenant campaign relation rejected');
        }
        const key = `${identity.tenantId}:${identity.provider}:${identity.providerEntityId}`;
        if (!adSets.has(key)) {
          adSets.set(key, {
            id: `adset-${++sequence}`,
            tenantId: create.tenantId,
            campaignId: create.campaignId,
            providerEntityId: create.providerEntityId,
          });
        }
        return adSets.get(key)!;
      }),
    },
    marketingAd: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const identity = where.tenantId_provider_providerEntityId;
        const parent = [...adSets.values()].find((record) => record.id === create.adSetId);
        if (!parent || parent.tenantId !== create.tenantId) {
          throw new Error('Cross-tenant ad set relation rejected');
        }
        const key = `${identity.tenantId}:${identity.provider}:${identity.providerEntityId}`;
        if (!ads.has(key)) {
          ads.set(key, {
            id: `ad-${++sequence}`,
            tenantId: create.tenantId,
            adSetId: create.adSetId,
            providerEntityId: create.providerEntityId,
          });
        }
        return ads.get(key)!;
      }),
    },
    marketingSpend: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const identity = where.tenantId_adId_date;
        const parent = [...ads.values()].find((record) => record.id === create.adId);
        if (!parent || parent.tenantId !== create.tenantId) {
          throw new Error('Cross-tenant ad relation rejected');
        }
        const key = `${identity.tenantId}:${identity.adId}:${identity.date.toISOString()}`;
        if (!spends.has(key)) {
          spends.set(key, {
            id: `spend-${++sequence}`,
            tenantId: create.tenantId,
            adId: create.adId,
            date: create.date,
          });
        }
        return spends.get(key)!;
      }),
    },
  };

  return { prisma, campaigns, adSets, ads, spends };
}

describe('MetaConnector tenant-owned persistence', () => {
  it('isolates the same campaign, ad set, and ad external IDs across tenants', async () => {
    const { prisma, campaigns, adSets, ads } = createTenantAwarePrismaMock();
    const connector = new MetaConnector(prisma as any);

    await connector.sync(createContext('tenant-a'));
    await connector.sync(createContext('tenant-b'));

    expect(campaigns.size).toBe(2);
    expect(adSets.size).toBe(2);
    expect(ads.size).toBe(2);
    expect(new Set([...campaigns.values()].map((record) => record.id)).size).toBe(2);
    expect([...campaigns.values()].map((record) => record.tenantId).sort()).toEqual([
      'tenant-a',
      'tenant-b',
    ]);
  });

  it('does not let a tenant A sync overwrite tenant B records', async () => {
    const { prisma, campaigns, adSets, ads, spends } = createTenantAwarePrismaMock();
    const connector = new MetaConnector(prisma as any);

    await connector.sync(createContext('tenant-b'));
    const tenantBRecords = {
      campaign: [...campaigns.values()][0],
      adSet: [...adSets.values()][0],
      ad: [...ads.values()][0],
      spend: [...spends.values()][0],
    };

    await connector.sync(createContext('tenant-a'));

    expect([...campaigns.values()]).toContain(tenantBRecords.campaign);
    expect([...adSets.values()]).toContain(tenantBRecords.adSet);
    expect([...ads.values()]).toContain(tenantBRecords.ad);
    expect([...spends.values()]).toContain(tenantBRecords.spend);
    expect(prisma.marketingCampaign.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenantId_provider_providerEntityId: {
            tenantId: 'tenant-a',
            provider: 'meta',
            providerEntityId: 'meta_camp_123',
          },
        },
      }),
    );
  });

  it('rejects a cross-tenant relation before a child record is written', async () => {
    const { prisma } = createTenantAwarePrismaMock();
    prisma.marketingCampaign.upsert.mockResolvedValueOnce({
      id: 'tenant-b-campaign',
      tenantId: 'tenant-b',
    } as any);
    const connector = new MetaConnector(prisma as any);

    await expect(connector.sync(createContext('tenant-a'))).rejects.toThrow(
      'Cross-tenant marketing campaign relation rejected',
    );
    expect(prisma.marketingAdSet.upsert).not.toHaveBeenCalled();
  });

  it('rejects a cross-tenant ad-set result before an ad is written', async () => {
    const { prisma } = createTenantAwarePrismaMock();
    prisma.marketingAdSet.upsert.mockResolvedValueOnce({
      id: 'tenant-b-adset',
      tenantId: 'tenant-b',
    } as any);
    const connector = new MetaConnector(prisma as any);

    await expect(connector.sync(createContext('tenant-a'))).rejects.toThrow(
      'Cross-tenant marketing ad set relation rejected',
    );
    expect(prisma.marketingAd.upsert).not.toHaveBeenCalled();
  });

  it('rejects a cross-tenant ad result before spend is written', async () => {
    const { prisma } = createTenantAwarePrismaMock();
    prisma.marketingAd.upsert.mockResolvedValueOnce({
      id: 'tenant-b-ad',
      tenantId: 'tenant-b',
    } as any);
    const connector = new MetaConnector(prisma as any);

    await expect(connector.sync(createContext('tenant-a'))).rejects.toThrow(
      'Cross-tenant marketing ad relation rejected',
    );
    expect(prisma.marketingSpend.upsert).not.toHaveBeenCalled();
  });

  it('attaches spend to the correct tenant-owned ad identity', async () => {
    const { prisma, ads, spends } = createTenantAwarePrismaMock();
    const connector = new MetaConnector(prisma as any);

    const result = await connector.sync(createContext('tenant-a'));
    const ad = [...ads.values()][0];
    const spend = [...spends.values()][0];

    expect(result).toEqual({ success: true, syncedRecords: 4 });
    expect(spend).toMatchObject({ tenantId: 'tenant-a', adId: ad.id });
    expect(prisma.marketingSpend.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenantId_adId_date: expect.objectContaining({
            tenantId: 'tenant-a',
            adId: ad.id,
          }),
        },
        create: expect.objectContaining({ tenantId: 'tenant-a', adId: ad.id }),
      }),
    );
  });
});
