# P1-8C — Shipment Handoff + Courier Adapter

## 1. Baseline

- Branch: `main`
- Baseline commit: `6d80739492991c331899813864531666665c5e52`
- Dependency: approved P1-8A nullable `Shipment.providerShipmentId` schema addition and migration `20260816100000_p1_8_provider_shipment_id`
- Local database: PostgreSQL `localhost:5432/amos_dev`, schema `public`
- Migration state entering P1-8C: 16 migrations applied; P1-8A applied and database up to date

## 2. Handoff architecture

P1-8C extends the existing `ShippingProviderRegistry` and `ShippingManager`; it does not create a second provider system. `ShipmentHandoffService` is the canonical submission boundary:

1. resolve the explicit tenant/store/order/account scope;
2. require canonical fulfillment state `READY`;
3. require an enabled courier account tied to the exact fulfillment warehouse;
4. require an enabled store-provider mapping with the same provider code;
5. resolve or create the AMOS shipment and durable `ShipmentSyncJob` in a serializable transaction;
6. conditionally claim the CREATE job;
7. decrypt credentials only around the adapter call;
8. persist normalized provider identifiers and tracking data;
9. route canonical status changes through `OperationalStateTransitionsService`.

The legacy unscoped create/sync controller routes and legacy CREATE retry submission path now fail closed. Existing legacy provider implementations remain available to their existing internal paths, but are not selectable by the new handoff service.

## 3. Exact guards

- Auth, tenant, permission, and store-access guards protect the store-scoped controller.
- `storeId` is explicit; `tenantId` and actor identity come from authenticated server context.
- Order, fulfillment, shipment, warehouse, courier account, and store-provider queries are tenant/store scoped.
- Fulfillment must be canonical `READY`.
- The fulfillment warehouse is mandatory and must belong to the same tenant/store.
- No first-store, first-warehouse, first-provider, or first-account fallback exists.
- The browser cannot submit provider code, provider payload, COD amount, or canonical status.

## 4. Courier-account validation

The selected `CourierAccount` must be enabled, belong to the current tenant, reference the exact fulfillment warehouse, and use a provider code matching an enabled `StoreShippingProvider` for the exact tenant/store. A null warehouse, disabled account, disabled provider, provider mismatch, cross-store account, or cross-warehouse account fails closed. Eligible-account responses contain only safe identifiers and display names; encrypted credentials are never returned.

## 5. Adapter contract

The existing provider-neutral contract now supports explicit scoped operations through `ShippingManager`:

- `validateConfiguration(providerId, context)`
- `createShipmentWithContext(providerId, context, normalizedRequest)`
- `getShipmentStatusWithContext(providerId, context, trackingNumber)`
- adapter-owned explicit `normalizeStatus(rawStatus)`

Unsupported or unregistered providers fail closed. Existing optional adapter capabilities are not forced.

## 6. Normalized request

The server constructs `NormalizedCourierShipmentRequest` from trusted AMOS data. It contains AMOS shipment/order IDs, stable idempotency key, recipient/delivery fields, canonical `HOME` or `STOP_DESK` mode, authoritative COD total and currency, exact warehouse/account references, and a bounded parcel-item summary. It contains no credentials, raw Prisma records, provider-specific arbitrary payload, client-defined COD, or client-defined state.

## 7. Idempotency design

`Shipment.id` is the stable adapter idempotency key. Shipment and CREATE `ShipmentSyncJob` resolution occurs transactionally, and job claiming uses a conditional update. Repeated ordinary handoff requests reuse the existing shipment/job and return a known successful result without resubmission. This provides durable at-least-once recovery with adapter idempotency; it does not claim distributed exactly-once delivery.

Known limitation: a provider may succeed while local result persistence fails. Retrying uses the same `Shipment.id`, so a conforming provider adapter can return/reconcile the same remote shipment. Provider-specific reconciliation workflows remain deferred.

## 8. ShipmentSyncJob

CREATE submission state uses the existing `ShipmentSyncJob` model. Jobs are claimed conditionally, attempts are bounded, transient failures receive bounded exponential retry scheduling, and terminal exhaustion is recorded as failed. Persisted errors are sanitized. No secrets or raw provider response bodies are stored.

## 9. Provider result persistence

Trusted adapter results persist only normalized safe fields: `providerShipmentId`, package tracking number, safe raw-status fact, job outcome, and timestamps. Full HTTP responses are neither persisted nor exposed.

## 10. Provider shipment ID versus tracking number

`Shipment.providerShipmentId` stores the courier's shipment/entity identifier. `ShipmentPackage.trackingNumber` stores the tracking code. Tests verify that the two values remain separate and the operations projection exposes only safe normalized values.

## 11. Status normalization

Raw provider status is distinct from canonical AMOS shipment state. Each eligible adapter owns an explicit allowlisted mapping. Known mappings are submitted to the authoritative shipment transition service. Unknown raw statuses may be recorded as raw facts but cause no canonical state transition. Invalid canonical transitions fail closed.

## 12. Mock adapter

The existing mock provider is hardened as a deterministic, network-free development/test adapter. It derives distinct provider-shipment and tracking identifiers from the stable idempotency key and exposes explicit known status fixtures. It requires an explicit account selection, is allowed only outside production, and is never an automatic fallback.

## 13. DHD and unverified-provider safety

Local research establishes only high-level DHD API availability. Authentication, endpoints, create payload, status endpoint, webhook verification, rate limits, and error semantics remain unknown. The new handoff allowlist therefore excludes DHD and every other unverified provider implementation. No fabricated DHD/Yalidine/Maystro behavior is invoked. Provider-specific webhook intake remains disabled unless its verification contract is established.

## 14. API endpoints

- `GET /stores/:storeId/shipments/courier-accounts?warehouseId=...`
- `POST /stores/:storeId/shipments/handoff`
- `POST /stores/:storeId/shipments/:shipmentId/sync`
- Existing fulfillment route delegates to the same handoff service and now requires `courierAccountId`.

The handoff body contains only `orderId` and `courierAccountId`. Manual sync is store scoped and derives account/provider context from persisted shipment data.

## 15. UI behavior

The fulfillment operations panel exposes handoff only for READY work with an explicit warehouse. It loads eligible safe account summaries, requires selection and confirmation, disables submission when unavailable, and shows loading, safe error, success, provider reference, tracking, and canonical state. Store/order changes clear account selection and prior results. The shipping list shows the provider shipment reference separately from tracking. No credentials reach the browser and there is no direct state control or broad visual redesign.

## 16. Security review

- Exact tenant/store/warehouse/account scoping: PASS
- READY-only handoff: PASS
- IDOR/cross-store/cross-warehouse tests: PASS
- Explicit account; no fallback: PASS
- Credentials decrypted only at the narrow call boundary and cleared afterward: PASS
- Credentials/raw payloads absent from API projections, logs, persisted job errors, and tests: PASS
- Provider errors sanitized: PASS
- Canonical state transitions remain authoritative: PASS
- Unknown raw status cannot mutate canonical state: PASS
- Legacy unscoped CREATE submission fenced: PASS
- No unsigned/unverified courier webhook enabled: PASS
- New HIGH/CRITICAL issue: none identified

## 17. Files changed

P1-8C changes shipping/fulfillment backend services, controllers, DTOs, provider abstractions, mock adapter, targeted tests, and the fulfillment/shipping operations UI. It also includes the already-approved P1-8A schema, migration, and review report. The final exact file list is available from `git diff --name-only` plus untracked files before owner staging.

## 18. Tests

- Shipping: 20 suites, 105 tests passed
- Fulfillment Center: 2 suites, 35 tests passed
- Operational States: 1 suite, 20 tests passed
- Total: 23 suites, 160 tests passed

No destructive E2E or database reset was run.

## 19. Builds

- API production build: PASS
- Web production build: PASS

The web build retains three pre-existing React hook dependency warnings in `OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader`; none is introduced by P1-8C.

## 20. Prisma status

- Prisma validation: PASS
- Additional P1-8C schema changes: none
- Additional migrations: none
- Approved P1-8A field remains nullable and backward compatible

## 21. Database status

P1-8B had already applied the approved migration to local `localhost:5432/amos_dev/public`. P1-8C did not run `db push`, reset, seed, manual SQL, backfill, or any additional migration.

## 22. Deferred work

- Verified production courier contracts and provider-specific adapters
- Provider-specific reconciliation after external-success/local-persistence failure
- Verified webhook signatures and event mappings
- Scheduled polling/rate-limit strategy
- Cancellation/label capabilities where verified
- Broader shipment UI and courier-account administration

## 23. Remaining HIGH/CRITICAL issues

None introduced by P1-8C. Unverified legacy provider adapters remain fenced from this new production handoff path and require separate evidence-backed review before enablement.

## 24. Final verdict

**PASS**
