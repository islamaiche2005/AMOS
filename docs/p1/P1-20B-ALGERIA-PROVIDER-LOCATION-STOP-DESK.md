# P1-20B — Algeria Provider Location & STOP_DESK Foundation

## 1. Baseline

- Branch: `main`.
- Approved baseline: `0ce4711cf66eaeec5ed2e91f5bc4104431600132`.
- P1-20B resumed from that clean baseline. The 17 untracked EverShop research files remained untouched and unstaged.

## 2. Original schema gap

AMOS had a global `Wilaya` model and a provider-owned `PickupPoint`, but no canonical `Commune`, provider-to-Wilaya mapping, or provider-to-Commune mapping. `PickupPoint.wilaya` and `PickupPoint.commune` were legacy free-form strings without internal location identity or provenance.

## 3. Approved design decision

Status: **accepted and implemented**.

The selected design adds `Commune`, `ProviderWilayaMapping`, and `ProviderCommuneMapping`, extends `PickupPoint`, and reuses `ShipmentProvider`. A polymorphic mapping table, a second courier-provider table, and a separate `ProviderDesk` model were rejected because they weaken relational constraints or duplicate an existing canonical concept.

Trade-off: separate tables create more relations, but make provider/internal uniqueness, ownership, and location invariants explicit. No tenant or Store key is added because these are global provider-contract reference records.

## 4. Commune model

`Commune` has a UUID `id`; restrictive `wilayaId` relation; `code`; Arabic/French and optional English names; required `source`, `sourceVersion`, and `verifiedAt`; `isActive`; timestamps; provider mappings; and pickup points.

Constraints are unique `(wilayaId, code)` and index `(wilayaId, isActive)`. The same Commune code may therefore exist in a different Wilaya.

## 5. Provider Wilaya mapping

`ProviderWilayaMapping` relates one `ShipmentProvider` to one internal `Wilaya` with opaque `providerWilayaId`, required provenance/version/verification fields, active state, and timestamps. Both foreign keys use `onDelete: Restrict`.

Uniqueness is `(providerId, wilayaId)` and `(providerId, providerWilayaId)`, so external identifiers remain independent across providers.

## 6. Provider Commune mapping

`ProviderCommuneMapping` relates a `Commune` to one `ProviderWilayaMapping` with opaque `providerCommuneId`, required provenance/version/verification fields, active state, and timestamps. Both foreign keys use `onDelete: Restrict`.

Uniqueness is `(providerWilayaMappingId, communeId)` and `(providerWilayaMappingId, providerCommuneId)`. Read projections fail closed as `INVALID_LOCATION` when the Commune Wilaya differs from the parent mapping Wilaya, and remain unverified if either child or parent provenance is incomplete/inactive.

## 7. PickupPoint / STOP_DESK extension

`PickupPoint` remains the canonical provider-owned STOP_DESK/agency reference. Existing provider-scoped unique `(providerId, code)` and legacy strings remain unchanged. Nullable `wilayaId`, `communeId`, `source`, `sourceVersion`, and `verifiedAt` were added, with explicit `wilayaRef`/`communeRef` relations and restrictive deletion behavior.

Indexes are `(providerId, wilayaId, isActive)` and `(providerId, communeId, isActive)`. A Commune mismatch is `INVALID_LOCATION`; legacy nullable records remain readable as `UNVERIFIED_PROVENANCE`.

## 8. Ownership and global reference data

`Commune`, both provider mappings, and `PickupPoint` are global. They have no `tenantId` or `storeId`. `CourierAccount` remains tenant/Store/Warehouse scoped. `CustomerAddress.communeId` and `OrderAddress.communeId` retain their legacy unconstrained text semantics with no backfill or new foreign key.

## 9. Provenance and version semantics

New Commune and provider-mapping rows require source, source version, and verification timestamp. A verified operational PickupPoint requires an internal Wilaya plus non-empty source/version, a verification timestamp, active state, and—when a Commune is set—an exact Commune/Wilaya match.

Schema presence never grants a provider capability, enables a provider, activates an adapter, or makes an external integration production-ready.

## 10. Application validation invariants

- Active Communes are read only through an exact persisted `wilayaId`.
- Provider-Commune projections validate `Commune.wilayaId == ProviderWilayaMapping.wilayaId`.
- PickupPoint projections validate `Commune.wilayaId == PickupPoint.wilayaId` when `communeId` is present.
- Provider-Commune verification also requires a verified active parent Wilaya mapping.
- Global mapping/STOP_DESK reads require `shipping.manage` and explicit SuperAdmin authority; ordinary Store access is insufficient.
- No global reference-data mutation route was opened in this batch, so unapproved writes remain closed.

## 11. Migration SQL review

Migration: `20260913083641_p1_20b_location_stop_desk_foundation`.

The generated SQL was inspected before deployment. It contains three `CREATE TABLE` statements, five nullable `ADD COLUMN`s on `pickup_points`, approved indexes, and restrictive foreign keys. It contains no `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, rename, destructive column alteration, data rewrite, insert, update, or delete.

## 12. Tests

Focused P1-20B plus bounded regressions: **12 suites, 116 tests, all passing** after the final parent-provenance assertion.

Coverage includes schema uniqueness scope, exact Wilaya reads, cross-Wilaya fail-closed behavior, SuperAdmin authorization, legacy nullable PickupPoint compatibility, verified-only STOP_DESK behavior, CourierAccount eligibility, P1-19 shipping containment, pricing, checkout, shipment handoff, and provider-registry isolation. External provider calls: **0**.

## 13. Builds

- `@amos/shared`: PASS.
- `@amos/api`: PASS.
- `@amos/web`: PASS.

## 14. Prisma status

- `prisma validate`: PASS.
- Migration count: **18**.
- `prisma migrate status`: database schema is up to date; **0 pending**.

## 15. Local database migration result

The reviewed migration was deployed only to `localhost:5432`, database `amos_dev`, schema `public`, using `npm.cmd run migrate:deploy --workspace=@amos/database`.

Post-deploy Prisma reads reported: `communes=0`, `providerWilayas=0`, `providerCommunes=0`, `verifiedPickupPoints=0`, and `wilayas=8`.

## 16. 58-static-vs-8-persisted Wilaya gap

The repository catalog contains 58 Wilayas while the local database persists 8. P1-20B deliberately does not invent or backfill the missing 50. This is the mandatory data-readiness gate before any Commune or provider-location import.

## 17. Data-import status

**NONE.** Imported rows: **0**. No Commune, provider mapping, or desk dataset—including EcomFlow material—was copied, seeded, or inferred.

## 18. Provider activation status

**NONE.** No provider capability, Store provider, CourierAccount, adapter, or external-provider verification state changed.

## 19. External calls

External courier calls: **0**. Tests used only local mocks and service doubles.

## 20. Remaining risks

- **HIGH — data readiness:** 50 static Wilayas are absent from persisted reference data, so nationwide Commune ingestion must not begin.
- **HIGH — source approval:** no authoritative, licensed, versioned Commune/provider-location/desk dataset is approved; production provider mapping remains unavailable by design.
- **CRITICAL:** none found in the implemented additive foundation.

## 21. Next recommended batch

Create a dedicated P1-20C Wilaya reconciliation batch before any Commune work:

1. Owner-approve one authoritative 58-Wilaya source with license, version/date, provenance URL or artifact, and checksum.
2. Diff its 58 codes/names against both the static AMOS catalog and the 8 persisted rows.
3. Preserve existing Wilaya UUIDs and dependent relations; resolve name differences explicitly.
4. Add the missing codes through a separately reviewed, idempotent data migration or approved seed update—never an implicit schema backfill.
5. Verify exactly 58 unique codes, Arabic/French/English naming policy, migration replay safety, and all dependent checkout/pricing/address regressions.
6. Only after that gate passes, approve a separate Commune dataset and then one provider mapping/STOP_DESK source at a time.

## 22. Result

**P1-20B PASS** — the approved additive schema, restrictive relations, verified-only read foundation, local migration, focused regressions, builds, Prisma validation, and zero-data/zero-external-call boundaries pass. Production location ingestion remains correctly blocked by the next data-readiness gate.
