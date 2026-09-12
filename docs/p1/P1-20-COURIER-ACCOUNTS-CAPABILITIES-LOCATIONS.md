# P1-20 — Courier Accounts, Provider Capabilities & Location Mapping

## 1. Baseline

- Branch: `main`.
- Verified baseline commit: `545d387`.
- Work resumed from the existing working tree; no reset, checkout, regeneration, staging, commit, or push was performed.
- The 17 pre-existing untracked files under `research/platforms/evershop/` remained untouched.
- `research/ecomflow-reference/` was read only as an architectural reference and was not modified.

## 2. Current AMOS courier architecture

The preserved canonical path is:

`Order/Fulfillment READY -> explicit Store -> explicit Warehouse -> exact enabled CourierAccount -> matching registered adapter -> Shipment/ShipmentSyncJob -> normalized canonical state/outbox`

P1-20 adds Store-scoped account administration and a canonical provider/capability registry around that P1-8/P1-19 path. It does not create a parallel shipment path, select the first account/provider, change pricing authority, or call an external courier during management operations.

## 3. EcomFlow treasures used

EcomFlow was useful only for identifying integration concerns: courier credentials, provider abstractions, location translation, home/desk delivery vocabulary, tracking, labels, and webhook verification. Its PHP/WordPress code, endpoints, credentials, provider claims, and location IDs were not treated as current production truth and were not copied.

## 4. Provider registry

- `courier-provider.catalog.ts` is the compile-time allowlist and metadata source.
- The registry normalizes provider codes, rejects duplicate registrations, exposes bounded public profiles, and fails unknown providers explicitly.
- Registered codes are `MOCK`, `ECOTRACK`, `YALIDINE`, `ZREXPRESS`, `NOEST`, `MAYSTRO`, `DHD`, and `EMS`.
- Store enablement is separate from registry presence. Enabling `MOCK` explicitly upserts only the existing canonical shipping-provider configuration for the selected Store, never rates or a default provider.

## 5. Provider verification model

The public statuses are `VERIFIED_INTERNAL`, `UNVERIFIED_EXTERNAL`, and `VERIFIED_OFFICIAL`. `MOCK` is internally verified. Every external provider remains `UNVERIFIED_EXTERNAL`, has no trusted credential fields or granted capabilities, and cannot become handoff-eligible. No external contract, endpoint, credential, webhook, location, or desk claim was fabricated.

## 6. Capability model

The registry uses explicit capabilities: `TEST_CREDENTIALS`, `QUOTE_RATES`, `CREATE_SHIPMENT`, `TRACK_SHIPMENT`, `CANCEL_SHIPMENT`, `UPDATE_SHIPMENT`, `GET_LABEL`, `HOME_DELIVERY`, `STOP_DESK`, `LOCATIONS`, and `WEBHOOKS`.

`ShippingManager`, shipment handoff, and webhook resolution assert the required capability before adapter execution. Missing support produces `OPERATION_NOT_SUPPORTED`. Account state cannot grant a capability absent from the verified provider profile. `MOCK` has ten verified internal capabilities; `WEBHOOKS` is intentionally absent.

## 7. CourierAccount ownership and scoping

- Routes require authentication, tenant context, RBAC, Store access, UUID parameters, and an exact `storeId`.
- Account ownership is derived from its Warehouse. Create/update/enable require an active, non-deleted Warehouse whose tenant and Store match the route.
- Reads and mutations use exact tenant/Store/account predicates; provider identity is immutable after creation.
- External unverified providers may only be represented as disabled, unconfigured placeholders. They cannot be enabled or used for handoff.
- Disable is used instead of delete so historical references remain valid.

## 8. Credential handling

- Accepted secret fields come only from the verified provider catalog and are length-bounded.
- Secrets are encrypted with the existing authenticated AES-GCM service before persistence.
- Blank fields on update preserve the existing encrypted value.
- Credentials, ciphertext, IVs, authentication tags, passwords, tokens, and secret-like values are never returned by list/detail/mutation/test responses or audit projections.
- Decryption remains confined to an authorized provider operation context and is not used by list/detail APIs.

## 9. Account eligibility

Eligibility is deterministic: exact tenant + Store + Warehouse + enabled/configured account + active Warehouse + enabled Store provider + registered adapter + verified `CREATE_SHIPMENT` capability. The response separates `configured`, `enabled`, provider verification, adapter availability, Store enablement, and `handoffEligible`. Disabled, mismatched, unsupported, or unverified accounts fail closed; no first-account fallback exists.

## 10. HOME and STOP_DESK

`HOME_DELIVERY` and `STOP_DESK` are canonical capability values. Shipment preparation asserts the selected delivery mode before any local Shipment row is created. Account administration displays these capabilities but cannot manufacture them. Pricing and order snapshots remain the P1-4 authority.

## 11. Location model

The current schema has canonical `Wilaya` rows but no canonical `Commune` entity. Provider location identity is not equivalent to an AMOS Wilaya code/name, and a desk is not equivalent to a Wilaya or Commune. Therefore internal IDs, provider IDs, display names, version/provenance, verification state, and active state must remain separate.

## 12. Provider location mapping status

**PRISMA GATE REQUIRED.** The current `PickupPoint` shape stores provider plus free-form `wilaya`/`commune` strings and lacks Store-safe mapping identity, source version, verification provenance, and internal Commune ownership. No mapping was persisted or inferred.

Smallest additive proposal for a separately approved migration:

- `Commune`: `id`, `wilayaId`, stable internal `code`, localized names, `isActive`, timestamps; unique `(wilayaId, code)` and index `(wilayaId, isActive)`.
- `ProviderLocationMapping`: `id`, `shipmentProviderId`, `kind` (`WILAYA` or `COMMUNE`), optional `wilayaId`, optional `communeId`, provider location/code values, `source`, `sourceVersion`, `verificationStatus`, `verifiedAt`, `isActive`, timestamps; unique provider/internal target and provider/external identity, plus lookup indexes.
- Service validation would require exactly the internal relation appropriate to `kind`; provider-neutral AMOS geography stays authoritative.

These mappings should be global to the verified provider contract, not tenant/Store-owned. Store ownership remains on Warehouse/CourierAccount. Merchant overrides, if ever justified, require a separate future Store-scoped model.

Suggested migration name: `p1_20_provider_location_mappings_and_desks`. Backfill: none; create empty tables, preserve existing `Wilaya` and legacy `PickupPoint` rows, and import only later from separately verified provider sources. Registry/config alone is insufficient because external IDs and desks require durable uniqueness, versioning, provenance, lifecycle, and queryable relations.

## 13. Desk mapping status

**PRISMA GATE REQUIRED.** Proposed `ProviderDesk`: `id`, `shipmentProviderId`, immutable `providerDeskId`, display name, `wilayaId`, optional `communeId`, address/coordinates only when verified, `source`, `sourceVersion`, `verificationStatus`, `verifiedAt`, `isActive`, timestamps. Constraints: unique `(shipmentProviderId, providerDeskId)` and indexes for `(shipmentProviderId, wilayaId, communeId, isActive)`. Existing free-form pickup-point data is not backfilled or asserted as authoritative.

## 14. Protocol adapter analysis

The internal `ShippingProvider` interface and centralized HTTP client remain the canonical seam. No SDK was adopted because no current official SDK/contract evidence exists in the repository. External adapter source remains available for later verification, but empty verified capability sets prevent its use through the canonical registry. `MOCK` is the only mutation-safe adapter in this batch.

## 15. Webhook compatibility

P1-19 exact-account webhook resolution is preserved: provider URL identity, signed account, Store/Warehouse/account/shipment ownership, and tracking must agree before canonical synchronization. The registry now additionally requires `WEBHOOKS`; no current profile grants it, so webhook execution fails closed instead of assuming support.

## 16. UI

- Added Arabic RTL-first `/dashboard/shipping/courier-accounts` and linked it from Shipping operations.
- The page requires explicit Store context and explicit provider/Warehouse selection.
- It supports list, detail/edit, create, disable/re-enable, safe credential test, verified provider enablement, and read-only capability display.
- Provider identity is disabled during edit; unavailable external providers and unsupported actions are disabled.
- Store changes clear all prior Store accounts, providers, warehouses, form state, notices, errors, and in-flight result visibility.
- Location and desk cards show the explicit Prisma gate rather than fabricated mappings.
- P1-15 semantic tokens preserve light/dark readability.

## 17. RBAC and security

- Reads reuse `shipping.read`; mutations reuse `shipping.manage`.
- `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard` remain authoritative.
- Request bodies cannot select tenant/Store ownership, arbitrary provider paths, fields, endpoints, or capabilities.
- Store enablement is explicit and server-derived; it never creates rates or sets a default.
- Audit payloads are bounded and secret-free.
- Static review found no active first-provider or first-account backend fallback. A UI preselection from the already server-filtered eligible-account list remains a convenience only; the handoff request still sends an exact account ID.

## 18. Tests and count

Final focused runs: **26 suites, 156 tests, all passing**.

- P1-20 account/registry/manager/handoff/webhook: 6 suites, 57 tests.
- Shipping adapters, HTTP boundary, pricing, containment, retries, shipment reads/status, and security: 17 suites, 82 tests.
- StoreAccess and Warehouse regressions: 3 suites, 17 tests.

Provider tests used mocked HTTP clients; they made no real courier request.

## 19. Builds

- `@amos/shared`: PASS.
- `@amos/api`: PASS.
- `@amos/web`: PASS, including the new courier-account route.
- Web emitted one pre-existing P1-18 `MediaUploader` hook-dependency warning; it is outside P1-20 and is not a build failure.

## 20. Prisma and migrations

- No Prisma schema, migration, generated client, or seed file was changed.
- `prisma validate`: PASS.
- `prisma migrate status`: 17 migrations found; `amos_dev.public` is up to date.
- No migration, db push/reset, seed, or direct SQL was run.

## 21. Local MOCK test data

Application APIs created the one authorized account:

- Store: `0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8` (`Default Store`).
- Warehouse: `0da7e72d-da00-4f86-bfe5-eefc51551a4d`.
- Store provider configuration: `e7c37d7e-000a-450a-a388-b3e3dec1cb06` (`MOCK`), created because the Store had no existing MOCK enablement.
- CourierAccount: `01371c93-b7bc-4ad7-891e-93b6787ef2f8`, `AMOS P1-20 MOCK Courier`.

The smoke verified create/list/detail/update, secret-free projections, immutable provider identity, credential test, eligible-account inclusion, disable/ineligibility, re-enable/eligibility, and provider capability metadata. It created no Shipment, Order, Warehouse, inventory, location, desk, or external-provider data. External provider calls: **0**.

The production web build rendered the account, its exact Warehouse, status/capability badges, disabled external providers, immutable provider selector, and Prisma-gate cards. The UI credential test returned `نجح اختبار MOCK المحلي دون اتصال خارجي.` A cache-isolated local origin on port 3002 was used after the original browser retained a stale port-3001 Next.js chunk; current HTTP checks for the built web server passed.

## 22. Unresolved provider verification gaps

- Yalidine, DHD, Ecotrack, Maystro, Noest, ZR Express, and EMS lack repository-local current official contract evidence.
- Their credential schemas, operation capabilities, webhook algorithms, location feeds, desk IDs, rate behavior, error semantics, and idempotency rules remain unverified.
- Existing external adapter files are not certification evidence; the registry grants them no capabilities.

## 23. Remaining HIGH/CRITICAL risks

- Scoped CourierAccount/capability implementation: no unresolved HIGH or CRITICAL issue found.
- Location/desk persistence is an explicit gated design gap, not an active unsafe path; external provider operations and mapping ingestion remain disabled.
- Legacy unregistered mapper/configuration fallbacks remain contained from P1-19 and were not broadened. They should be removed only after an evidence-backed external provider batch.

## 24. Recommended next batch

Obtain owner approval for the additive Commune/location/desk schema, then verify one provider from current official documentation end to end. Implement its credential schema, capabilities, HTTP/SDK contract, signed webhooks, location/desk ingestion with provenance/versioning, reconciliation, and contract tests. Keep every other provider unverified and disabled.

## 25. Result

**P1-20 PARTIAL PASS + PRISMA GATE** — CourierAccount management, provider registry/capabilities, Store/Warehouse authorization, credential safety, deterministic eligibility, MOCK smoke, UI, tests, and builds pass. Provider location and desk persistence correctly stops at the unapproved Prisma gate.
