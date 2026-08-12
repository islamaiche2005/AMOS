-- P0-F1A staged tenant isolation for legacy marketing data.
-- Existing rows intentionally remain unowned ("tenantId" IS NULL).

-- Add nullable ownership columns so no legacy ownership is invented.
ALTER TABLE "marketing_campaigns" ADD COLUMN "tenantId" TEXT;
ALTER TABLE "marketing_adsets" ADD COLUMN "tenantId" TEXT;
ALTER TABLE "marketing_ads" ADD COLUMN "tenantId" TEXT;
ALTER TABLE "marketing_spends" ADD COLUMN "tenantId" TEXT;

-- Add tenant-aware identities before removing unsafe global identities.
CREATE UNIQUE INDEX "marketing_campaigns_id_tenantId_key"
  ON "marketing_campaigns"("id", "tenantId");
CREATE UNIQUE INDEX "marketing_campaigns_tenantId_provider_providerEntityId_key"
  ON "marketing_campaigns"("tenantId", "provider", "providerEntityId");

CREATE UNIQUE INDEX "marketing_adsets_id_tenantId_key"
  ON "marketing_adsets"("id", "tenantId");
CREATE UNIQUE INDEX "marketing_adsets_tenantId_provider_providerEntityId_key"
  ON "marketing_adsets"("tenantId", "provider", "providerEntityId");

CREATE UNIQUE INDEX "marketing_ads_id_tenantId_key"
  ON "marketing_ads"("id", "tenantId");
CREATE UNIQUE INDEX "marketing_ads_tenantId_provider_providerEntityId_key"
  ON "marketing_ads"("tenantId", "provider", "providerEntityId");

CREATE UNIQUE INDEX "marketing_spends_tenantId_adId_date_key"
  ON "marketing_spends"("tenantId", "adId", "date");

CREATE INDEX "marketing_campaigns_tenantId_idx" ON "marketing_campaigns"("tenantId");
CREATE INDEX "marketing_adsets_tenantId_idx" ON "marketing_adsets"("tenantId");
CREATE INDEX "marketing_ads_tenantId_idx" ON "marketing_ads"("tenantId");
CREATE INDEX "marketing_spends_tenantId_idx" ON "marketing_spends"("tenantId");

-- Replace global external-ID uniqueness only after tenant-aware indexes exist.
DROP INDEX "marketing_campaigns_providerEntityId_key";
DROP INDEX "marketing_adsets_providerEntityId_key";
DROP INDEX "marketing_ads_providerEntityId_key";
DROP INDEX "marketing_spends_adId_date_key";

-- Replace single-column hierarchy foreign keys with tenant-matching foreign keys.
-- PostgreSQL MATCH SIMPLE preserves legacy rows whose tenantId remains NULL while
-- enforcing matching (id, tenantId) pairs for every tenant-owned relation.
ALTER TABLE "marketing_adsets"
  DROP CONSTRAINT "marketing_adsets_campaignId_fkey";
ALTER TABLE "marketing_ads"
  DROP CONSTRAINT "marketing_ads_adSetId_fkey";
ALTER TABLE "marketing_spends"
  DROP CONSTRAINT "marketing_spends_adId_fkey";

ALTER TABLE "marketing_campaigns"
  ADD CONSTRAINT "marketing_campaigns_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_adsets"
  ADD CONSTRAINT "marketing_adsets_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_adsets"
  ADD CONSTRAINT "marketing_adsets_campaignId_tenantId_fkey"
  FOREIGN KEY ("campaignId", "tenantId")
  REFERENCES "marketing_campaigns"("id", "tenantId")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_ads"
  ADD CONSTRAINT "marketing_ads_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_ads"
  ADD CONSTRAINT "marketing_ads_adSetId_tenantId_fkey"
  FOREIGN KEY ("adSetId", "tenantId")
  REFERENCES "marketing_adsets"("id", "tenantId")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_spends"
  ADD CONSTRAINT "marketing_spends_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_spends"
  ADD CONSTRAINT "marketing_spends_adId_tenantId_fkey"
  FOREIGN KEY ("adId", "tenantId")
  REFERENCES "marketing_ads"("id", "tenantId")
  ON DELETE CASCADE ON UPDATE CASCADE;
