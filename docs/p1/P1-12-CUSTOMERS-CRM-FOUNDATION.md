# P1-12 — Customers & CRM Foundation

## 1. Baseline

- Branch: `main`
- Baseline commit: `6309cde346c0504d0745cbad0a71c67862960ca1`
- Scope: operational customer profiles and history only
- Prisma schema changes: none
- Migration/database writes: none

## 2. Readiness

Verdict: **READY WITHOUT PRISMA CHANGES**.

The existing schema contains the persistence needed by the P1-12 pass gate:

- `Customer` is a tenant-level identity with `@@unique([tenantId, phonePrimary])`.
- `Order` supplies the explicit tenant/store evidence used to make CRM views store-scoped.
- `OrderAddress`, `OrderItem`, `discountSnapshot`, and `shippingSnapshot` preserve historical commercial and delivery evidence.
- canonical confirmation, fulfillment, shipment, return, and COD records provide operational state.

The readiness review considered three approaches:

1. Add `storeId` to `Customer`. Rejected: it would duplicate a deliberately tenant-shared identity and require migration/backfill policy.
2. Return the tenant-level `Customer` graph directly. Rejected: it leaks cross-store orders, addresses, cached statistics, notes, and internal fields.
3. Build a store-evidence read model. Selected: a customer is visible only when a non-draft, non-deleted order exists for the explicit tenant/store pair.

Consequences of the selected design:

- one tenant customer identity can safely be recognized across stores;
- each operational view exposes only evidence from the current store;
- no first-store fallback exists;
- deleting a store relationship from the request cannot broaden a query;
- no data migration or duplicate identity model is needed.

## 3. Customer identity

Checkout already normalizes Algerian primary and secondary phones through `AlgeriaCommercePackService` before `OrdersService` matching. The public checkout contract does not accept `customerId`; it constructs customer identity from server-normalized input. Repeated normalized primary-phone checkout matches the tenant-level identity rather than creating a format-only duplicate.

The new CRM projections normalize valid Algerian phone values to E.164. Invalid legacy values are preserved as legacy evidence rather than guessed or rewritten.

Tenant-wide identity sharing is explicitly supported by the current schema. Store visibility is never inherited from the identity itself: a store-specific order is mandatory evidence.

## 4. Store/tenant ownership

All new routes use:

- `AuthGuard`
- `TenantGuard`
- `PermissionGuard`
- `StoreAccessGuard`
- `Permissions.CUSTOMERS_READ`
- UUID-validated `storeId` and `customerId` route parameters

The service independently verifies an active store belongs to the current tenant. Customer list/detail/history queries repeat `tenantId`, `storeId`, `customerId`, and `deletedAt` constraints. A customer ID from another store returns not found.

The previous `/customers` controller returned raw tenant-wide Prisma graphs and had no store route parameter for `StoreAccessGuard`. It is no longer registered in `CustomersModule`. The internal `CustomersService` and `CustomersListener` remain available for existing domain behavior, while dashboard traffic enters only through the new store-scoped read controller.

## 5. Customer list

Endpoint:

`GET /stores/:storeId/customers`

Behavior:

- bounded page size: 1–50, default 20;
- deterministic order: `lastOrderAt DESC`, `createdAt DESC`, `id DESC`;
- bounded search text: 80 characters;
- name and normalized phone search;
- optional Wilaya and activity-date filters applied to store order evidence;
- safe projection only: identity, order count, latest order, and latest store-evidenced location;
- no tenant IDs, tags, notes, cached tenant-wide statistics, or raw Prisma graph.

## 6. Customer profile

Endpoint:

`GET /stores/:storeId/customers/:customerId`

The profile returns:

- safe identity and normalized phone fields;
- up to five unique addresses derived only from immutable order-address snapshots in this store;
- order counts and historical value;
- first and last store order dates;
- confirmation-attempt count;
- transparent confirmation, delivery, and COD evidence summaries;
- deterministic duplicate-candidate review;
- explicit `null` for unsupported notes and risk controls.

`CustomerAddress` is not returned because it has tenant/customer ownership but no store provenance. Using `OrderAddress` prevents an address captured in one store from appearing in another store's CRM.

## 7. Order history

Endpoint:

`GET /stores/:storeId/customers/:customerId/orders`

The history is bounded to 1–50 rows and ordered by `createdAt DESC`, then `id DESC`. It returns:

- order reference/date and commerce state;
- subtotal, discount, shipping, total, and currency;
- P1-9 product/variant/SKU/attribute snapshots;
- whitelisted discount and shipping snapshot fields;
- confirmation, fulfillment, shipment, return, and COD states.

Mutable live product or variant names are not read. Extra JSON keys are dropped from snapshot responses so provider configuration or secret-like values cannot leak through malformed legacy JSON.

## 8. Confirmation history

The profile reports the total number of canonical confirmation attempts in the store. Each order-history row includes its canonical confirmation state, attempt count, and last-attempt timestamp. Full free-text attempt notes are not duplicated into the customer profile.

Order and confirmation detail views now include a safe customer-profile link. Only the customer ID already attached to the scoped order is used; the destination enforces the store boundary again.

## 9. Delivery/return reliability

The metrics are evidence-based and non-opaque:

- delivered evidence: order `DELIVERED`/`COMPLETED` or canonical shipment `DELIVERED`;
- return evidence: order `RETURNED`, a non-cancelled canonical return, or canonical shipment `RETURNED`;
- a returned order is excluded from delivered successes;
- cancelled count: order `CANCELLED` or `FAILED`;
- delivery denominator: delivered + returned;
- confirmation denominator: `CONFIRMED` + `REJECTED` + `EXPIRED`;
- COD denominator: `COD_SETTLED` + `COD_VOIDED`.

Ratios are `null` until at least three terminal observations exist. Pending and incomplete legacy orders are excluded from denominators instead of being treated as failures. No AI score or automatic blacklist is created.

## 10. Duplicate detection

Duplicate candidates use deterministic normalized phone overlap only:

- primary-to-primary overlap;
- primary-to-secondary overlap;
- secondary-to-secondary overlap.

Candidate queries remain tenant/store scoped and bounded. Broad suffix lookup is only a database candidate pre-filter; application normalization must confirm an exact E.164 overlap before a candidate is returned. Responses contain name, masked phone ending, and reason. At most 20 candidates are returned with a truncation indicator.

No fuzzy matching and no automatic merge are implemented.

## 11. Notes/risk behavior

The legacy `Customer.notes` and `Customer.status` fields are tenant-level and lack the store provenance, author relation, bounded note history, and audit lifecycle required by this batch. Exposing write controls would allow a store-scoped operator to affect a shared tenant identity without sufficient evidence.

Therefore:

- profile `notes` is `null`;
- profile `risk` is `null`;
- no notes or blacklist mutation API/UI was added;
- checkout behavior is unchanged;
- a future additive, owner-reviewed persistence design is required before these controls are enabled.

This is deferred functionality, not a P1-12 pass-gate blocker.

## 12. RBAC

Customer list, profile, and history require the existing `customers.read` permission. Store access remains an independent backend guard. The frontend does not create a second permission model and treats HTTP 403 as an explicit permission state.

Notes and risk permissions were not invented because their safe persistence is deferred.

## 13. Privacy/security

Verified controls:

- no arbitrary browser-supplied `tenantId`;
- explicit `storeId` on every CRM route;
- customer detail/history IDOR blocked by tenant/store order evidence;
- no cross-store phone lookup in the CRM API;
- bounded search and pagination;
- minimal PII projection;
- no raw audit records, provider payloads, credentials, secrets, metadata, tags, or tenant IDs;
- no first-store fallback;
- no automatic merge or blacklist;
- no marketing, AI, loyalty, or campaign behavior.

## 14. UI routes

- `/dashboard/customers`
- `/dashboard/customers/:customerId`

The implementation extends the existing operations shell rather than redesigning it. It provides search, pagination, loading, empty, retry, 403, store-required, profile, reliability, duplicate-warning, addresses, and bounded order-history states.

Store changes immediately clear list rows, profile, history, errors, and pagination state. Responses are tagged by their originating store before rendering, and cancelled effects cannot repopulate prior-store data.

## 15. Files changed

API:

- `apps/api/src/modules/customers/customer-operations.controller.ts`
- `apps/api/src/modules/customers/customer-operations.controller.spec.ts`
- `apps/api/src/modules/customers/customer-operations.service.ts`
- `apps/api/src/modules/customers/customer-operations.service.spec.ts`
- `apps/api/src/modules/customers/dto/customer-operations.dto.ts`
- `apps/api/src/modules/customers/customers.module.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.spec.ts`

Web:

- `apps/web/src/app/dashboard/customers/page.tsx`
- `apps/web/src/app/dashboard/customers/[id]/page.tsx`
- `apps/web/src/components/operations/CustomerOperations.tsx`
- `apps/web/src/components/operations/OrdersOperations.tsx`
- `apps/web/src/components/operations/ConfirmationOperations.tsx`
- `apps/web/src/lib/api/customers.ts`
- `apps/web/src/types/customers.ts`
- `apps/web/src/types/orders.ts`
- `apps/web/src/types/operations.ts`

Documentation:

- `docs/p1/P1-12-CUSTOMERS-CRM-FOUNDATION.md`

## 16. Tests/counts

Targeted P1-12 and regressions:

- 32 suites passed;
- 235 tests passed;
- 0 failed.

Coverage included customers, checkout, orders, confirmation center, shipping, storefront, and storefront theme. New customer coverage includes explicit scopes, bounded pagination, phone normalization, filters, not-found isolation, evidence metrics, low-sample handling, duplicate review, safe immutable snapshots, legacy-null behavior, route guards, and RBAC metadata.

The web workspace has no frontend unit-test framework. No new framework was introduced. Store-switch protection is implemented in the existing React effect/state pattern and is type/build verified.

## 17. API build

`npm.cmd run build --workspace=@amos/api`: **PASS**.

## 18. Web build

`npm.cmd run build --workspace=@amos/web`: **PASS**.

Three existing React hook dependency warnings remain in unrelated files:

- `OrderDetailsPanel.tsx`
- `WilayaPricesTable.tsx`
- `MediaUploader.tsx`

No P1-12 file introduced a build warning.

## 19. Prisma validation

`npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**.

## 20. Migration status

- Target: PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`.
- Filesystem migrations: 17.
- Pending migrations: 0.
- Status: database schema is up to date.

P1-12 did not create or apply a migration.

## 21. Database changes

None. No schema edit, migration, backfill, seed, repair, or application row mutation was performed.

## 22. Deferred CRM/marketing work

- store/audited customer notes;
- explicit manual risk/blacklist lifecycle and audit;
- reviewed customer merge workflow;
- advanced segmentation;
- campaigns, email, SMS, WhatsApp automation;
- loyalty/rewards;
- AI scoring or recommendations.

## 23. HIGH/CRITICAL findings

- New HIGH/CRITICAL issues: none.
- Resolved in this batch: the dashboard no longer consumes raw tenant-wide `/customers` projections; those routes are not registered.
- Deferred design gap: safe notes/risk persistence. It is fail-closed and not externally manageable, so it is not an active exposure.

## 24. Final verdict

**PASS**

The readiness, implementation, security, tests, API build, web build, Prisma validation, migration status, and diff integrity gates pass. No new HIGH/CRITICAL issue was found.
