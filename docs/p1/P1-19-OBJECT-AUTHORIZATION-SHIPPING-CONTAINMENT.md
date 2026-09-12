# P1-19 — Object Authorization & Shipping Path Containment

## 1. Baseline

- Branch: `main`
- Verified baseline: `6dbaa95`
- The 17 untracked files under `research/platforms/evershop/` were not read, changed, staged, or pushed.
- EcomFlow material was used only as an architectural reference. No WordPress/PHP implementation was copied.

## 2. Authorization audit

The audit covered MarketingPixel CRUD/analytics, integration controllers, settings, shipping-company and rate configuration, shipment reads and mutations, courier-account selection, warehouse binding, webhooks, retries, provider resolution, and frontend Store context.

The recurring unsafe pattern was tenant-only authorization around objects that are operationally owned by a Store. The fixed boundary is now: authenticated identity → active tenant membership → explicit Store → StoreAccess → RBAC → tenant/Store/object predicate.

## 3. MarketingPixel findings

- `/marketing` accepted optional Store query values and did not use `PermissionGuard` or `StoreAccessGuard`.
- Pixel get/update/delete predicates used tenant plus object ID, so another Store in the same tenant was not excluded.
- Create trusted a client-selected Store without proving the current membership could access it.
- Raw records exposed tenant internals and arbitrary settings could carry secrets.
- The web pixel UI was not keyed by selected Store and used mismatched `platform/enabled` fields.
- `MarketingSpend` has tenant attribution but no authoritative Store relation; combining it with Store-scoped order revenue would leak/mix inaccessible Store data.

## 4. MarketingPixel fixes

- All pixel and marketing analytics routes moved under `/stores/:storeId/marketing`.
- UUID parsing, `StoreAccessGuard`, permission checks, and exact `{ tenantId, storeId, id }` object predicates are applied.
- Pixel writes use serializable transactions and do not accept tenant or Store ownership from the body.
- Provider values are bounded to the currently supported public pixel identifiers.
- Cross-Store update/delete fail before mutation; cross-tenant Store access fails before list access.
- Store-scoped analytics deliberately returns 503 until `MarketingSpend` has authoritative Store attribution.

## 5. Marketing RBAC

- Analytics: `ANALYTICS_READ`.
- Pixel reads: `SETTINGS_READ`.
- Pixel create/update/delete: `SETTINGS_MANAGE`.
- Existing permissions were reused, avoiding Prisma/seed changes.
- Store access remains membership-row based. Tenant OWNER or ADMIN labels do not bypass it; only the existing explicit platform SuperAdmin behavior remains.

## 6. Secret and response safety

- Pixel and shipping settings recursively reject secret-like keys before persistence.
- Pixel responses omit `tenantId` and return only Store ID, provider, public pixel ID/name/state, sanitized non-secret settings, and timestamps.
- Shipping-company/rate responses omit tenant internals and credentials.
- Webhook persistence remains allowlisted and does not store signatures, tracking values, customer PII, raw credentials, or raw provider bodies.
- Integration endpoints now actually execute `PermissionGuard`; their existing credential-safe projections remain authoritative.

## 7. Canonical shipping architecture

The preserved P1-8 path is:

`Order/Fulfillment → READY → explicit Store handoff → explicit Warehouse → explicit enabled CourierAccount → matching registered CourierAdapter → Shipment + ShipmentSyncJob → normalized canonical state/outbox`

Canonical write entrypoints are the Store-scoped shipment handoff/sync controller and the existing fulfillment-center wrapper that delegates to `ShipmentHandoffService`. Shipping price authority remains the P1-4 pricing engine and order snapshot, not a provider response.

## 8. Legacy shipping paths found

- Tenant-only `ShipmentsController` read/status routes.
- `ShippingManager` methods that resolved configuration from tenant/provider and defaulted a missing provider to MOCK.
- Legacy retry actions for CREATE_SHIPMENT and SYNC_SHIPMENT.
- Webhook shipment resolution by tenant plus tracking number rather than exact account.
- Tenant-only shipping-company/rate configuration and client-driven global provider creation.
- Unregistered adapters/drivers/engines/operation resolver code with no runtime imports.

## 9. Path classification

| Path | Before | Result |
|---|---|---|
| `ShipmentHandoffService` and explicit-context manager methods | C — active safe wrapper | CANONICAL / SAFE |
| Fulfillment-center `create-shipment` wrapper | C — active safe wrapper | CANONICAL / SAFE |
| Tenant-only `ShipmentsController` | D — active bypass risk | LEGACY-CONTAINED; controller unregistered |
| Tenant/provider-only `ShippingManager` methods | D — active bypass risk | LEGACY-CONTAINED; explicit failure |
| Legacy retry CREATE/SYNC actions | D — active bypass risk | LEGACY-CONTAINED; explicit failure |
| Webhook tenant/tracking lookup | D — active bypass risk | SAFE; exact account/warehouse/Store/provider lookup and canonical delegation |
| Old company/rate routes | D — active bypass risk | SAFE; replaced by Store routes and exact predicates |
| `ProviderConfigurationResolver` | E — runtime use depended on legacy manager | A — unregistered/unused after containment |
| Unregistered adapters/drivers/engines/operation pipeline | A — unused | A — retained, not deleted |

## 10. Containment and delegation decisions

- The legacy shipment controller source remains for traceability but was removed from module registration.
- Legacy shipment service entrypoints and manager methods now fail explicitly instead of selecting an implicit Store, Warehouse, account, or provider.
- Both legacy retry actions fail explicitly and persist only normalized bounded errors.
- New Store-scoped order read/manual status routes repeat object scope in service predicates; state writes still go through `OperationalStateTransitionsService`.
- Webhook synchronization delegates to `ShipmentHandoffService.sync` after exact account binding.
- No broad shipping rewrite or unproven legacy deletion was performed.

## 11. CourierAccount authorization

- Handoff and sync require an exact enabled account ID, tenant, provider, and warehouse.
- The account warehouse must be active, undeleted, and belong to the selected Store and tenant.
- The provider must be enabled for the Store and match the registered adapter.
- Credentials are decrypted only at provider use, never projected, and cleared from the operation context afterward.
- Webhooks bind the URL provider, signed account, warehouse, Store, shipment provider/account, and tracking number before sync.

## 12. Warehouse boundary

- No implicit Warehouse selection was added.
- Eligible-account reads require an explicit warehouse ID and exact Store/tenant ownership.
- Handoff validates order Warehouse, CourierAccount Warehouse, and selected Store as the same authority.
- P1-17 Warehouse scoping remains unchanged.

## 13. Provider fallback review

- The missing-provider → MOCK fallback was removed.
- Shipping-company creation can only select an existing active global provider; it cannot fabricate one from client input.
- No first-provider or first-account fallback remains in an active mutation path.
- Current handoff adapter policy remains MOCK-only outside production; all other unverified adapters fail explicitly.

## 14. Shipment state and error handling

- Provider-derived status enters through the canonical handoff normalization and transition service.
- Manual status changes require StoreAccess/RBAC, an exact Store-scoped shipment predicate, and a valid canonical enum/transition.
- Legacy provider sync and direct tenant-only status mutation are denied.
- Provider failures are converted to safe `BadGatewayException`/bounded persisted errors; raw bodies, headers, URLs, stacks, and credentials are not returned.
- A failed remote action does not directly overwrite a valid canonical shipment state.

## 15. Frontend Store-context changes

- Marketing analytics and pixel calls include selected Store ID.
- Pixel rows/forms clear when Store changes; UI field names now match `provider/isActive`.
- Marketing analytics shows the deliberate Store-attribution unavailable state instead of tenant-wide data.
- Shipping companies, company details, and rates use selected Store and clear prior Store data.
- Order shipment read/status calls use the order Store ID.
- The hard-coded YALIDINE create button was removed; users are directed to the canonical fulfillment flow with explicit account selection.

## 16. Tests and count

Final focused runs: 22 suites, 174 tests, all passing.

- Authorization/marketing/settings/integrations: 5 suites, 17 tests.
- Shipping containment/handoff/webhook/state: 9 suites, 60 tests.
- Fulfillment/pricing/Warehouse/order regressions: 8 suites, 97 tests.

Coverage includes Store-scoped list/read/write predicates, cross-Store and cross-tenant denial, no OWNER/ADMIN Store bypass, secret rejection/sanitization, exact CourierAccount/Warehouse checks, unsupported provider behavior, no fallback, legacy controller/retry/manager containment, normalized failures, and canonical state transitions.

## 17. Builds

- `@amos/shared`: PASS.
- `@amos/api`: PASS.
- `@amos/web`: PASS.
- Web emitted one pre-existing P1-18 `MediaUploader` hook-dependency warning; it is outside P1-19 and is not a build failure.

## 18. Prisma and migrations

- No Prisma schema, generated client, seed, or migration was changed.
- `prisma validate`: PASS.
- `prisma migrate status`: 17 migrations found; database schema is up to date.
- No migration, db push/reset, seed, or direct SQL was run.

## 19. Manual smoke

Local API `http://localhost:4000/api/v1` and web `http://localhost:3001` both returned 200 health responses before the smoke.

Authenticated read-only verification used existing Store `0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8`:

- login 201; profile and accessible Store discovery 200;
- marketing pixels 200;
- marketing analytics 503 as designed (Store attribution gate);
- shipping companies, shipment list, warehouses, and eligible courier accounts 200;
- random inaccessible Store marketing and shipping requests 404;
- legacy tenant-only shipment route 404;
- sampled warehouse exposed no eligible courier accounts; no MOCK or real provider method was called.

Business verification was GET-only. Authentication created only the application’s normal refresh-session/audit records. No shipment, order, provider, account, Warehouse, pixel, rate, or settings row was created or changed.

## 20. Remaining legacy paths

- The unregistered `ShipmentsController`, `ProviderConfigurationResolver`, and old adapters/drivers/engines/operation pipeline remain as contained source pending a later evidence-backed cleanup.
- Legacy public manager/service signatures remain only as explicit failure facades for compatibility.
- Marketing server API helper remains Store-scoped but is currently unused by the client dashboard.

## 21. Remaining HIGH/CRITICAL risks

- Scoped P1-19 HIGH: none unresolved.
- Scoped P1-19 CRITICAL: none found.
- Deferred design gap: `MarketingSpend` cannot safely support Store analytics until it gains authoritative Store attribution. The current route fails closed, so this is not an active disclosure path.
- Unverified real courier adapters remain non-authoritative and blocked by the current handoff allowlist.

## 22. Recommended P1-20

Proceed with **P1-20 — Courier Accounts, Provider Capabilities & Location Mapping**: make account lifecycle Store-aware, formalize verified capability/location mapping, onboard providers without implicit fallback, and add an additive Store attribution proposal for marketing spend in a separately approved Prisma batch.

## 23. Result

**P1-19 PASS** — subject to owner review. No scoped active mutation bypass, unresolved HIGH/CRITICAL finding, Prisma change, staging, commit, or push remains.
