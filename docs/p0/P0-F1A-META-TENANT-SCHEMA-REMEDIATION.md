# P0-F1A — Meta Marketing Tenant Schema Remediation

## 1. Root cause

Baseline: `15cc9aa07cb558cecb48ef6e3dda3bc2829cfd96` on `main`.

`MarketingCampaign`, `MarketingAdSet`, `MarketingAd`, and `MarketingSpend` had no tenant ownership. Campaign, ad-set, and ad external identifiers were globally unique, and `MetaConnector.sync()` upserted hard-coded provider identities without persisting its trusted `SyncContext.tenantId`. A second tenant therefore resolved to the first tenant's records. Marketing analytics and profit calculation also read spend without tenant scope.

## 2. Existing unsafe uniqueness model

- `MarketingCampaign.providerEntityId`, `MarketingAdSet.providerEntityId`, and `MarketingAd.providerEntityId` used global `@unique` constraints.
- Provider identity was stored separately, but the unique keys did not include `provider` or `tenantId`.
- `MarketingSpend` used global `@@unique([adId, date])` and inherited the globally shared ad identity.
- The campaign → ad set → ad → spend relations used ID-only foreign keys and could not express tenant equality.

## 3. New ownership model

All four models receive nullable `tenantId` plus an optional `Tenant` relation. Ownership is tenant-level because `IntegrationConnector` and `SyncContext` are tenant-scoped and provide no trusted store identity. Adding `storeId` would require an arbitrary store fallback or an unrelated domain redesign, so P0-F1A does not add it.

New Meta writes always set a non-null tenant ID. Campaign, ad-set, and ad identities use `(tenantId, provider, providerEntityId)`. Spend identity uses `(tenantId, adId, date)`. Composite `(child parent ID, tenantId)` foreign keys enforce that tenant-owned children can only reference parents owned by the same tenant.

## 4. Exact schema changes

- Added optional `Tenant` relations and `tenantId String?` to:
  - `MarketingCampaign`
  - `MarketingAdSet`
  - `MarketingAd`
  - `MarketingSpend`
- Added corresponding collection relations to `Tenant`.
- Replaced global external-ID uniqueness on campaign/ad-set/ad with `@@unique([tenantId, provider, providerEntityId])`.
- Replaced spend `@@unique([adId, date])` with `@@unique([tenantId, adId, date])`.
- Added tenant indexes to all four tables.
- Added `(id, tenantId)` unique keys to campaign/ad-set/ad so PostgreSQL can enforce composite tenant-matching foreign keys.
- Changed ad-set → campaign, ad → ad-set, and spend → ad relations to composite `(id, tenantId)` relations.

No existing column or table is deleted or renamed.

## 5. Migration strategy

Local development migration: `20260812100000_p0_f1a_meta_tenant_isolation`.

The SQL is deliberately staged:

1. Add four nullable `tenantId` columns.
2. Create seven tenant-aware unique indexes and four tenant lookup indexes.
3. Only after those indexes exist, remove the three global external-ID unique indexes and the old spend identity index.
4. Replace three ID-only hierarchy foreign keys with tenant-matching composite foreign keys.
5. Add four tenant foreign keys.

The SQL contains no `UPDATE`, `INSERT`, `DELETE FROM`, `TRUNCATE`, `DROP TABLE`, or `DROP COLUMN` statement. After owner review, the exact migration was applied successfully to PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`. It was not applied to any remote or production database.

## 6. Why existing rows remain unowned

There is no deterministic, reviewed provenance that maps every existing global marketing row to a tenant. Assigning ownership from names, provider IDs, the first store, or the first connector would invent ownership and could create cross-tenant exposure. All existing rows therefore retain `tenantId = NULL` until a separately approved data audit and backfill.

Tenant-scoped application reads do not return these unowned rows. That is an intentional fail-closed compatibility trade-off.

## 7. PostgreSQL NULL and composite-unique implications

PostgreSQL's ordinary unique indexes treat `NULL` values as distinct. Consequently:

- Multiple legacy unowned rows may share the same provider/external identity after the global index is removed.
- Tenant-owned rows have a non-null tenant ID and are uniquely constrained within `(tenantId, provider, providerEntityId)`.
- Different tenants may safely use the same external Meta identity.

The composite hierarchy foreign keys use PostgreSQL's default `MATCH SIMPLE` behavior. A legacy row with `tenantId = NULL` remains valid because the composite relationship is not checked when one referencing component is null. For every new tenant-owned row, both components are non-null and the database enforces parent ID and tenant equality.

## 8. Application changes

- `MetaConnector.sync()` now persists `SyncContext.tenantId` in all four entities.
- Campaign, ad-set, and ad upserts use tenant/provider/external-ID composite keys.
- Spend upserts use tenant/ad/date identity.
- Parent IDs are obtained only from tenant-scoped upserts, checked before child writes, and protected by database composite foreign keys after migration.
- Marketing analytics restrict spend reads to the requested tenant.
- Profit calculation derives tenant scope from the trusted order and scopes direct and relation-based spend lookup.
- The existing integration E2E fixture has tenant-scoped marketing assertions and cleanup, but no E2E or database-writing test was run in this task.
- Credential access and Batch 1E security boundaries are unchanged.
- Final read-only scans confirmed there is no global `providerEntityId` lookup in Meta sync, and no production credential or secret value was introduced. A high-confidence secret-pattern scan returned zero matches.

## 9. Tests

Added eight focused unit tests:

- Same campaign, ad-set, and ad external IDs remain independent across two tenants.
- A tenant A sync cannot overwrite tenant B records.
- A cross-tenant campaign result is rejected before an ad-set write.
- A cross-tenant ad-set result is rejected before an ad write.
- A cross-tenant ad result is rejected before a spend write.
- Spend attaches to the correct tenant-owned ad.
- Marketing analytics spend reads carry tenant scope.
- Profit calculation derives marketing-spend tenant scope from the order.

Regression command:

`npm.cmd test --workspace=@amos/api -- --runInBand src/modules/integrations src/modules/marketing`

Result: 7 suites passed, 23 tests passed, 0 failed. This includes the eight new tests and existing integration credential, controller, migration, and webhook-security tests.

No database-backed E2E test was run.

## 10. Build and validation

- `npx.cmd prisma format --schema packages/database/prisma/schema.prisma`: PASS
- `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: PASS
- `npx.cmd prisma generate --schema packages/database/prisma/schema.prisma`: PASS; local generated client only
- `npx.cmd prisma migrate status --schema packages/database/prisma/schema.prisma`: PASS; 13 migrations found and local database schema is up to date
- `npm.cmd run build --workspace=@amos/api`: PASS
- `git diff --check`: PASS

## 11. Migration and database confirmation

Migration applied locally: **YES**.

- Target: PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`
- Applied migration: `20260812100000_p0_f1a_meta_tenant_isolation`
- Apply result: PASS; all 13 repository migrations are applied and Prisma reports the local schema is up to date
- No new migration was created during application or final verification.
- No `migrate dev`, `migrate reset`, `db push`, data backfill, credential repair, or manual data-mutation command was run.
- Existing marketing rows were not assigned an owner. Legacy `tenantId = NULL` values remain preserved.

## 12. Required future backfill and finalization

A separately authorized operation must:

1. Inventory all unowned rows and derive tenant ownership only from verified connector/account provenance.
2. Detect ambiguous ownership and duplicate identities before writing anything.
3. Backfill parent-to-child in campaign → ad set → ad → spend order inside controlled transactions.
4. Verify there are no null owners or cross-tenant relations.
5. Change `tenantId` to required fields in a separate reviewed migration.
6. Revalidate all tenant-aware uniqueness and relation constraints.

This task does not perform or authorize that work.

## 13. Remaining risks

- Legacy unowned rows are intentionally hidden from tenant-scoped analytics/profit reads until backfilled.
- PostgreSQL allows duplicate `NULL`-tenant provider identities after global uniqueness is removed. The reviewed production writers found in this task now always persist tenant ownership, but any future writer must do the same.
- The migration has been verified only on the approved local development database. Production execution remains outside P0-F1A authorization.
- Marketing creative, conversion, and audience models were outside the four-model approved scope and remain unchanged.

## 14. Verdict

**P0-F1A PASS.**

The tenant-isolation schema, local migration application, application changes, focused regressions, production build, Prisma validation/status, Git integrity, and security scans all pass. Legacy-data ownership backfill and `tenantId` finalization remain separately gated and were not performed.
