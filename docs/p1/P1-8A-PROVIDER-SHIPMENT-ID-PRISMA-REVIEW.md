# AMOS P1-8A — Provider Shipment ID Prisma Review

Date: 2026-08-16

## Final verdict

**SAFE TO APPLY LOCALLY**

The additive migration has been prepared and reviewed but has **not** been applied to any database.

## 1. Baseline commit

- Repository branch: `main`
- Baseline commit: `6d80739492991c331899813864531666665c5e52`
- Working tree at start: clean
- P1-8 implementation: blocked pending this persistence review
- Database at start: unchanged

## 2. Persistence gap

The existing shipment persistence already separates:

- selected account in `Shipment.courierAccountId`;
- tracking code in `ShipmentPackage.trackingNumber`;
- canonical state in `Shipment.canonicalStatus`;
- provider raw state in `Shipment.providerRawStatus`;
- durable CREATE/retry state in `ShipmentSyncJob`.

It did not contain a shipment-level field for the external courier/provider shipment identifier. The existing in-memory shipping domain uses the term `providerShipmentId`, so the approved field follows that vocabulary without creating another provider model.

## 3. Exact Shipment schema change

Only `Shipment` was extended:

```prisma
providerShipmentId String?

@@index(
  [courierAccountId, providerShipmentId],
  map: "shipments_account_provider_reference_idx"
)
```

The field is nullable so every existing shipment remains valid. No provider, account, package, status, history, or sync-job field was removed, renamed, repurposed, or made more restrictive.

## 4. Index added

The migration adds one non-unique lookup index named:

`shipments_account_provider_reference_idx`

It supports exact account-scoped provider-reference lookups. The name did not conflict with the schema or existing migrations and is below PostgreSQL's identifier-length limit.

## 5. Why trackingNumber cannot be reused

`ShipmentPackage.trackingNumber` is a carrier tracking code associated with a package. A provider shipment identifier is the provider's reference for the shipment submission and may differ from the tracking code. Reusing or inferring one from the other would conflate shipment and package identity, prevent accurate reconciliation, and fabricate data for legacy shipments.

## 6. Why global uniqueness is not used

Provider shipment identifiers are scoped to a selected courier account and are not guaranteed to be globally unique across providers or accounts. The new nullable multidimensional field therefore has no brittle global or nullable composite uniqueness constraint.

Duplicate prevention remains an account-scoped transactional service invariant for the pair:

- `courierAccountId`;
- `providerShipmentId`.

## 7. Future duplicate and idempotency policy

P1-8 implementation must:

- use `Shipment.id` as the stable adapter idempotency key;
- use `ShipmentSyncJob` with `jobType = CREATE` as durable submission/retry state;
- detect an existing active shipment and account-scoped provider reference transactionally;
- use serializable creation semantics consistent with existing AMOS concurrency patterns;
- claim durable CREATE work conditionally so only one worker submits it;
- preserve the same shipment/idempotency key across retries;
- document provider reconciliation when external success occurs before local result persistence.

This P1-8A change implements none of that orchestration.

## 8. Legacy-row behavior

- No existing shipment receives a provider identifier.
- Existing rows remain `providerShipmentId = null`.
- No tracking number is copied or inferred.
- No `UPDATE`, `DELETE`, backfill, seed, or data-repair statement exists.
- A trusted future provider workflow must supply every non-null value.

## 9. DHD fabricated-provider safety warning

The current DHD implementation contains fabricated or unverified behavior and must not be used by the new P1-8 shipment-submission path.

Existing read-only research verifies only that DHD exposes a high-level API/synchronization surface for parcel creation and status retrieval. The following remain unverified:

- authentication and token lifecycle;
- API base URL, version, and endpoints;
- create and tracking payload/response schemas;
- canonical status meanings;
- webhook payload and signature verification;
- rate limits;
- retry and error semantics.

No DHD source file or DHD-specific schema field was added or changed.

## 10. Migration file

`packages/database/prisma/migrations/20260816100000_p1_8_provider_shipment_id/migration.sql`

The migration SQL was prepared directly from the approved, validated additive schema delta. `prisma migrate dev` was not used because it would apply migration state to a development or shadow database.

## 11. SQL operations summary

The migration contains exactly:

- one `ALTER TABLE "shipments" ADD COLUMN "providerShipmentId" TEXT` operation;
- one `CREATE INDEX "shipments_account_provider_reference_idx"` operation on `courierAccountId` and `providerShipmentId`.

It affects no other table, enum, index, foreign key, or constraint.

## 12. Destructive-operation scan

Automated anchored scans found:

- additive `ALTER TABLE ... ADD COLUMN`: 1
- `CREATE INDEX`: 1
- `DROP TABLE`: 0
- `DROP COLUMN`: 0
- `DROP INDEX`: 0
- DML `UPDATE`: 0
- DML `DELETE`: 0
- DML `INSERT`: 0
- `TRUNCATE`: 0
- `SET NOT NULL`: 0
- `ALTER COLUMN`: 0
- foreign-key changes: 0
- enum changes: 0

There is no data rewrite, constraint replacement, backfill, or unrelated schema operation.

## 13. Prisma format result

`npx.cmd prisma format --schema packages/database/prisma/schema.prisma`: **PASS**

The formatter also normalized pre-existing alignment in unrelated models. Those formatting-only hunks were reverted so the final schema diff remains limited to the approved `Shipment` field and index.

## 14. Prisma validation result

`npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**

`git diff --check`: **PASS**

## 15. Database status

**NOT APPLIED**

- No local database connection was used.
- No remote or production database connection was used.
- No migration command was run.
- No database schema or row was modified.
- No backfill, seed, reset, push, manual SQL execution, or repair utility was run.

## 16. Exact files changed

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20260816100000_p1_8_provider_shipment_id/migration.sql`
- `docs/p1/P1-8A-PROVIDER-SHIPMENT-ID-PRISMA-REVIEW.md`

No shipment service, controller, adapter, DHD provider, sync-job, UI, credential, or state-machine source file was changed.

## 17. Final gate

The change is additive, nullable, provider-neutral, preserves all legacy shipments, separates provider identity from package tracking, contains no destructive or data-manipulation SQL, and has not touched any database.

**Final verdict: SAFE TO APPLY LOCALLY**
