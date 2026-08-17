# P1-9C — Order Commercial Integrity & Snapshot Hardening

## 1. Baseline

- Branch: `main`
- Baseline commit: `f1d2da4904adf492b4d3338a90602a20a09ae56e`
- P1-9A migration: `20260817100000_p1_9_order_commercial_integrity`
- Local database: PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`
- Database state before and after P1-9C application work: 17 migrations applied, zero pending
- P1-9C did not edit the approved Prisma schema or migration and performed no database write.

## 2. Canonical order creation path

`OrdersService.create` remains the single production commercial commit boundary. The flow is:

1. Validate explicit tenant, store, delivery, currency, and item context.
2. Start one Prisma `SERIALIZABLE` transaction.
3. Resolve any durable idempotent replay in tenant/store scope.
4. Validate the store, customer, coupon, shipping destination, products, variants, and inventory.
5. Run catalog pricing, coupon evaluation, and store shipping resolution with the same transaction client.
6. Construct bounded immutable item, discount, and shipping snapshots from server-loaded data.
7. Reconcile Decimal-normalized commercial totals.
8. Atomically increment `Store.nextOrderSeq` and create the order with the allocated sequence.
9. Insert `order.created.v1` through the existing durable outbox in the same transaction.
10. After commit, write the sanitized audit record and emit the existing ephemeral `order.created` event only for a newly created order.

No external network call is made inside the database transaction.

## 3. All order creation paths discovered

- Authenticated checkout: `CheckoutController` → `CheckoutService` → `OrdersService.create`.
- Authenticated/manual order API: `OrdersController.create` → `OrdersService.create`.
- No active storefront, import, payment-completion, or other production service directly creates an `Order` at this baseline.
- Direct `prisma.order.create` calls outside `OrdersService` are test/E2E fixture construction, not production creation paths.

Both production HTTP paths now require an `Idempotency-Key` and supply only its cryptographic hash plus a canonical request hash to the canonical service.

## 4. Durable idempotency design

- The raw `Idempotency-Key` is trimmed, bounded to 255 characters, SHA-256 hashed, and never persisted.
- The request hash uses stable key serialization and a normalized order/context payload scoped to tenant, store, and actor.
- The durable lookup is always constrained by `tenantId`, `storeId`, and `checkoutIdempotencyKeyHash`.
- Same scoped key plus the same request hash returns the existing committed order.
- Same scoped key plus a different request hash fails with a conflict.
- The database unique index is the durable authority across restarts and Redis loss.
- Redis stores only the request hash and order ID under a key containing the key hash. It is a best-effort lookup hint and is never trusted as the replay result.
- Redis read, parse, or write failures do not change the database-backed result.

This is a durable single-order creation guarantee for the scoped request; it is not a claim of distributed exactly-once delivery to external consumers.

## 5. Concurrency behavior

- Order creation uses Prisma `SERIALIZABLE` isolation.
- Serialization (`P2034`) and uniqueness (`P2002`) conflicts receive at most three bounded attempts.
- On an idempotency uniqueness conflict, the service re-reads the winning order using the full tenant/store/key scope and validates the request hash.
- Equivalent concurrent submissions can commit only one order and one durable `order.created.v1` event.
- Sequence, order, item snapshots, totals, shipping snapshot, and outbox insertion share one transaction. A later write failure rolls back the transaction; sequence gaps are acceptable if PostgreSQL conflict behavior ever makes one unavoidable.

## 6. Order numbering

- The timestamp/random generator was removed from the canonical path.
- `Store.nextOrderSeq` is atomically incremented with `store.update` in the order transaction.
- The returned sequence is stored in `Order.orderSequence`.
- New numbers use `ORD-{NORMALIZED_STORE_ID}-{SEQUENCE_PADDED_TO_6}`.
- The full store identifier keeps the existing global `Order.orderNumber` uniqueness compatible while the approved `[storeId, orderSequence]` index enforces store-local allocation.
- Different stores have independent sequence namespaces. Historical order numbers are neither read for allocation nor rewritten.

## 7. Product snapshot

New canonical order items persist the server-loaded product name, SKU, barcode when present, authoritative unit price, quantity, and line total. Client-provided product labels or prices are never accepted as snapshot authority. The current cart contract requires a valid active variant; product-only lines fail closed rather than inventing a variant or price.

## 8. Variant snapshot

`OrderItem.variantName` is populated from the active tenant/store-scoped `ProductVariant` selected during the transaction. Historical rendering uses the stored order item values and does not re-derive a purchased variant name or SKU from a mutable catalog relation.

## 9. Selected attributes

`OrderItem.selectedAttributes` receives a minimal array of:

```json
{
  "attributeId": "...",
  "attributeName": "Size",
  "valueId": "...",
  "value": "L"
}
```

Entries are sorted by stable attribute/value identifiers, limited to 50 entries, bounded to 256 characters for displayed name/value evidence, and constructed from the canonical variant relation. Variants with no options persist an explicit empty array. No raw Prisma object or arbitrary product metadata is copied.

## 10. Discount persistence

- The previously persisted automatic `discountTotal` alone omitted the separate coupon discount.
- The new canonical path persists `automatic discount + coupon discount` after two-decimal Decimal normalization.
- It rejects negative values, a discount above subtotal, or a grand total that does not reconcile with subtotal, shipping, tax, and total discount.
- Fixed, percentage with maximum, free-shipping, no-coupon, invalid-scope, and transaction-scoped coupon behavior are covered.
- `discountSnapshot` version 1 records safe coupon identity/configuration evidence, actual applied coupon amount, and explicit free-shipping intent. It contains no credentials or executable configuration.

## 11. Shipping selection snapshot

Every new canonical order requires a successful store-scoped `ShippingPricingEngine` resolution. `shippingSnapshot` version 1 persists:

- canonical `HOME` or `STOP_DESK`
- final accepted shipping amount and currency
- Wilaya ID and numeric code
- normalized commune text
- optional store shipping provider ID
- explicit free-shipping state and its `RULE`/`COUPON` source
- deterministic per-line product, variant, rule, amount, and explicit-free evidence

The shipping resolver and its ownership/rule reads use the same Prisma transaction as order creation. A missing quote, inconsistent currency, negative amount, or accidental zero without explicit free-shipping intent fails closed. Later pricing-rule edits cannot change the stored order shipping amount or snapshot.

## 12. Quote fingerprint

The approved JSON persistence is sufficient to carry a nested `quoteFingerprint` without another Prisma field. P1-9C therefore adds a deterministic SHA-256 fingerprint over the versioned canonical shipping snapshot before the fingerprint itself is attached. Object keys and shipping lines are normalized to stable order.

The fingerprint includes commercial rule/input/result evidence but excludes timestamps, customer PII, provider payloads, credentials, and secrets. Identical canonical quotes produce the same fingerprint; material amount, delivery-mode, or rule changes produce a different fingerprint. A separate database column or public multi-step quote token remains deferred.

## 13. Legacy compatibility

- No historical row was backfilled or renumbered.
- Nullable P1-9 fields remain valid for legacy orders.
- Operational detail prefers the immutable shipping snapshot delivery mode when present, then translates legacy `DeliveryType.OFFICE` to `STOP_DESK` at the read boundary.
- Legacy null selected attributes render as an empty array, and existing item snapshot fields remain the historical fallback.
- Ordinary order results exclude idempotency hashes, sequence internals, and raw snapshot JSON.
- Operational status, confirmation, fulfillment, shipment, COD, and return updates do not overwrite commercial snapshots.

## 14. Outbox and event behavior

- `order.created.v1` is written with `OutboxService` inside the same transaction as the order.
- Its payload contains only safe identifiers and commercial totals; it contains no customer PII, idempotency value, provider credential, or snapshot internals.
- An outbox write failure rejects and rolls back the order transaction.
- A durable idempotent replay does not create another outbox event, audit success, or ephemeral event.
- The existing EventEmitter remains an ephemeral post-commit signal and no second event framework was added.

## 15. Security review

- Tenant/store isolation is explicit in store, customer, coupon, product/variant, shipping rule/provider, and idempotency queries.
- There is no first-store fallback.
- The browser supplies no tenant ID authority; guards/request context remain authoritative.
- Checkout DTO validation rejects client totals/internal state. The legacy manual DTO fields `shippingCost` and `discount` remain backward-compatible inputs but are ignored by the canonical service.
- Product/variant names, attributes, prices, discount totals, shipping totals, grand totals, order sequence, order number, and snapshot values are server-derived.
- A Redis order ID is only a scoped hint and cannot retrieve another tenant/store order.
- Raw idempotency keys, provider payloads, credentials, and secrets are absent from persistence, audit metadata, events, and ordinary responses.
- No new PII logging was introduced.

## 16. Files changed

Approved P1-9A persistence files already present in the working tree:

1. `packages/database/prisma/schema.prisma`
2. `packages/database/prisma/migrations/20260817100000_p1_9_order_commercial_integrity/migration.sql`
3. `docs/p1/P1-9A-ORDER-COMMERCIAL-INTEGRITY-PRISMA-REVIEW.md`

P1-9C implementation and tests:

4. `apps/api/src/modules/checkout/checkout.service.ts`
5. `apps/api/src/modules/checkout/checkout.service.spec.ts`
6. `apps/api/src/modules/orders/order-commercial-integrity.ts`
7. `apps/api/src/modules/orders/order-commercial-integrity.spec.ts`
8. `apps/api/src/modules/orders/orders.controller.ts`
9. `apps/api/src/modules/orders/orders.controller.spec.ts`
10. `apps/api/src/modules/orders/orders.module.ts`
11. `apps/api/src/modules/orders/orders.service.ts`
12. `apps/api/src/modules/orders/orders.service.spec.ts`
13. `apps/api/src/modules/pricing/modifiers/coupon.modifier.ts`
14. `apps/api/src/modules/pricing/modifiers/coupon.modifier.spec.ts`
15. `apps/api/src/modules/pricing/modifiers/shipping.modifier.ts`
16. `apps/api/src/modules/pricing/modifiers/shipping.modifier.spec.ts`
17. `apps/api/src/modules/pricing/pipeline/pricing-context.ts`
18. `apps/api/src/modules/pricing/pipeline/pricing-modifier.interface.ts`
19. `apps/api/src/modules/pricing/pipeline/pricing-pipeline.ts`
20. `apps/api/src/modules/pricing/pricing.service.ts`
21. `apps/api/src/modules/pricing/pricing.service.spec.ts`
22. `apps/api/src/modules/shipping/shipping-rate.engine.ts`
23. `apps/api/src/modules/shipping/pricing/shipping-pricing.engine.ts`
24. `apps/api/src/modules/shipping/pricing/shipping-pricing.engine.spec.ts`
25. `docs/p1/P1-9C-ORDER-COMMERCIAL-INTEGRITY-IMPLEMENTATION.md`

The 17 pre-existing untracked EverShop research files were not edited, deleted, moved, formatted, or staged.

## 17. Tests and counts

Focused P1-9 suites after final additions:

- 8 suites
- 91 tests
- Result: PASS

The focused set covers checkout, direct order API idempotency, canonical order creation, helper/fingerprint behavior, pricing transaction propagation, coupons, shipping modification, and shipping pricing resolution.

Broader regressions:

- 7 suites
- 82 tests
- Result: PASS

The broader set covers shipping pricing configuration, fulfillment/inventory reservation evidence, operational state transitions, OutboxService, OutboxProcessor, ShippingManager, and the shipping provider registry.

Combined targeted result: **15 suites, 173 tests, all PASS**.

## 18. API build

`npm.cmd run build --workspace=@amos/api`: **PASS**.

## 19. Web build

`npm.cmd run build --workspace=@amos/web`: **PASS**.

The build reported three pre-existing React hook dependency warnings in unrelated files:

- `OrderDetailsPanel.tsx`
- `WilayaPricesTable.tsx`
- `MediaUploader.tsx`

No P1-9C frontend source was changed.

## 20. Prisma validation

`npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**.

Prisma Client had already been regenerated against the approved P1-9A schema before the final implementation validation.

## 21. Migration status

`npx.cmd prisma migrate status --schema packages/database/prisma/schema.prisma`: **PASS**.

- Target: local PostgreSQL `localhost:5432/amos_dev`, schema `public`
- Filesystem migrations: 17
- Applied migrations: 17
- Pending migrations: 0
- Database schema: up to date

## 22. Database changes during P1-9C

**NONE.**

P1-9C did not run migrate deploy/dev/reset, db push, seed, manual SQL, backfill, or any data-repair command. The already approved P1-9A migration was applied during P1-9B, before this implementation step.

## 23. Deferred work

- A public multi-step shipping quote/accept token protocol; the persisted fingerprint currently provides immutable evidence rather than client quote authorization.
- Database-level JSON schema validation for the versioned snapshots.
- Product-only cart lines without an explicit canonical variant.
- Line-level discount allocation; the current schema/pipeline supports authoritative order-level discount persistence.
- Historical snapshot/idempotency backfill, intentionally not approved.
- Import/storefront-specific adapters; future creation paths must call the canonical service and provide durable idempotency.

## 24. HIGH/CRITICAL findings

No new HIGH or CRITICAL issue was found. The confirmed P1-9 commercial-integrity gaps are remediated for new canonical orders. Legacy rows remain nullable by design and are not represented as having evidence that was never captured.

## 25. Final verdict

**PASS**

P1-9C meets the durable idempotency, concurrency-safe numbering, immutable snapshot, discount correctness, shipping fingerprint, legacy compatibility, build, validation, and regression gates without any additional Prisma or database change.
