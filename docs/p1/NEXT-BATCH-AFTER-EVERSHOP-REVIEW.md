# AMOS P1-9 — Order Commercial Integrity & Snapshot Hardening

Repository: `C:\Users\DELL\OneDrive\Documents\AMOS`

Branch: `main`

Approved review baseline: `d6accefdce32bcd82ad146b137a91fdbef23884c`

## Goal

Make the checkout-to-order boundary durably idempotent, collision-safe, immutable, and arithmetically reconcilable before AMOS opens a public storefront or imports orders from additional channels.

This batch protects the commercial system of record. It does not redesign checkout UX or add another pricing/provider architecture.

## Why this batch is next

Current source confirms:

1. checkout replay is cached in Redis only and is not committed atomically with the order;
2. `Store.nextOrderSeq` exists, but order creation uses timestamp plus a three-digit random suffix;
3. `OrderItem.variantName` exists but is not populated during creation;
4. selected variant attributes/options are mutable references rather than immutable order facts;
5. coupon calculation writes `pricingContext.couponDiscount`, while order creation stores only `pricingContext.discountTotal`;
6. order line records are reconstructed from current variant prices instead of the final calculated line context;
7. the selected shipping rule/provider/service/office/quote version and price components are not snapshotted on the order;
8. the existing `ShippingQuoteSnapshot` belongs to shipment and has no active order-creation usage.

Public storefront, Shopify import, finance, analytics, fulfillment, courier operations, and AI all depend on complete orders. Fixing these invariants later would require historical backfill that cannot recover facts that were never stored.

## Scope

### 1. Read-only reconfirmation

Before editing:

- verify branch, HEAD, and working tree;
- preserve the EverShop research and reconciliation documents;
- inspect exact current Prisma definitions for `Store`, `Order`, `OrderItem`, `OrderAddress`, `Coupon`, `CouponUsage`, `ShippingPricingRule`, `ShippingQuoteSnapshot`, and related provider models;
- trace checkout, pricing modifiers, shipping pricing resolution, order creation, order-number generation, and Redis idempotency;
- identify every order creation entry point, including admin/internal callers;
- record the exact candidate file list.

Do not infer that checkout is the only order writer.

### 2. Mandatory Prisma design gate

A schema change is expected, but none is pre-approved.

Before changing `schema.prisma`, create:

`docs/p1/P1-9A-ORDER-COMMERCIAL-INTEGRITY-PRISMA-PROPOSAL.md`

The proposal must contain exact Prisma-style definitions and evaluate the smallest additive design for:

- durable checkout/order idempotency scoped by tenant and explicit store;
- request fingerprint persistence and conflict semantics;
- collision-safe store order sequence/reference persistence if current fields are insufficient;
- immutable selected variant/attribute/options snapshot;
- line-level base price, applied discount, final price, and currency reconciliation;
- order-level coupon/promotion snapshot sufficient to explain the total;
- immutable shipping selection/quote snapshot, including canonical delivery mode, provider/rule identity, safe office/service reference when present, price components, currency, and calculation/version timestamp;
- legacy rows and nullable/backward-compatible fields;
- indexes and concurrency constraints;
- ownership and service-layer invariants that Prisma cannot express.

The gate must compare extending current models versus adding one-to-one snapshot/idempotency models. Do not create a second order, payment, pricing, or shipping ledger.

After writing the proposal, **STOP for owner approval before editing Prisma or generating a migration**.

### 3. Durable idempotency

After schema approval:

- persist the client idempotency key and a canonical request fingerprint in the same database transaction as the order;
- scope uniqueness to authenticated/resolved `tenantId` and explicit `storeId`;
- same key + same fingerprint returns the original safe result;
- same key + different fingerprint fails with conflict;
- concurrent same-key requests create exactly one order;
- a database commit followed by Redis/cache failure must still replay the committed order;
- Redis may remain an optimization, never the authority;
- no first-store fallback and no browser-supplied tenant ID.

Do not store the raw checkout payload when a bounded canonical hash and safe metadata are sufficient.

### 4. Collision-safe order references

- replace timestamp/random reference generation;
- use an atomic, transactionally claimed sequence or an equally strong reviewed mechanism;
- reuse `Store.nextOrderSeq` if its global/reference uniqueness implications can be made correct;
- preserve the current `Order.orderNumber` compatibility contract unless the Prisma proposal explicitly proves an additive migration path;
- handle concurrency without retrying unsafe side effects;
- references must remain deterministic, readable enough for operations, and unambiguous across stores/tenants.

Do not derive uniqueness from a mutable store slug alone.

### 5. One authoritative commercial calculation

- checkout passes only trusted product/variant quantities, location, delivery mode, and authorized provider selection context;
- pricing remains server-authoritative;
- persist data from the final canonical pricing result rather than re-reading/recomputing lines independently;
- make transaction-client support explicit where calculation and persistence must share one boundary;
- use the repository's Decimal conventions and define rounding once;
- verify:

  `sum(final line totals) - order-level discounts + shipping + tax = order total`

- define coupon/promotion allocation semantics when a discount is order-level;
- reject negative, NaN, inconsistent-currency, or unreconcilable results;
- preserve explicit free-shipping semantics from P1-4.

Do not allow `CreateOrderDto.shippingCost`, `discount`, unit prices, totals, pricing-rule IDs, or internal states to become authoritative.

### 6. Immutable item snapshot

At order creation persist, at minimum where available:

- product ID and variant ID as optional navigation references;
- product name;
- variant display name;
- SKU and barcode;
- selected attributes/options required to explain what was bought;
- quantity;
- authoritative base/unit price;
- line discount/allocation;
- final line price;
- currency.

Later product, variant, attribute, SKU, price, or catalog deletion must not change the historical order projection.

Do not serialize a full Product/Variant Prisma record.

### 7. Immutable order/shipping snapshot

Persist the commercial delivery choice needed to explain the order:

- canonical `HOME` / `STOP_DESK` mode (`OFFICE` only as compatibility projection);
- Wilaya code/label snapshot and current typed commune value;
- normalized delivery address fields already present;
- selected store shipping provider safe identity, if any;
- safe office/service reference only when explicitly selected and validated;
- resolved shipping pricing rule/version identity where applicable;
- base price and applicable safe pricing components;
- final shipping amount and currency;
- explicit free-shipping reason/source;
- calculation timestamp or version.

Provider credentials, raw provider payloads, webhooks, tokens, and customer data unrelated to delivery are forbidden.

### 8. Legacy compatibility

- keep current orders readable;
- no destructive rename/drop;
- no speculative backfill of missing historical facts;
- legacy nullable snapshots must display an explicit unavailable state, not current catalog/provider values disguised as history;
- preserve existing `Order.status` compatibility and all P0 operational state machines;
- do not change inventory reservation/consume behavior;
- do not change COD delivery-versus-settlement policy.

### 9. Read models

Update safe operational order projections only as needed to read immutable values. Existing APIs must not expose:

- raw idempotency keys or request fingerprints;
- internal pricing-rule configuration;
- credentials or provider raw payloads;
- unrelated customer history.

## Non-goals

- public storefront pages or cart UI;
- visual redesign;
- courier-account administration;
- new/live courier adapters;
- payment-provider registry or online payments;
- CMS/page builder or theme system;
- GraphQL;
- generalized hook/module discovery;
- Shopify import;
- AI behavior;
- inventory/state-machine redesign;
- historical-data inference or backfill;
- commit or push without owner approval.

## Architecture constraints

- NestJS explicit module composition remains authoritative.
- Current `PricingPipeline`, `ShippingRateEngine`, and P1-4 shipping pricing remain the only pricing path; do not create a parallel calculator.
- Current Orders service is the canonical persistence boundary unless discovery proves a safer existing boundary.
- Critical calculation, idempotency claim, order number allocation, snapshots, coupon usage, and order persistence must have a clearly reviewed atomicity strategy.
- External provider calls must not occur inside the order transaction.
- Durable events remain AMOS outbox events; EventEmitter is ephemeral only.
- No arbitrary code/hooks are introduced.

## Security constraints

- explicit tenant and store scope on every query and uniqueness check;
- no first-store fallback;
- no IDOR through order/idempotency identifiers;
- do not expose whether another tenant/store used a key;
- no client-authoritative prices, discounts, shipping amount, state, provider payload, or order number;
- canonical bounded request hashing; never log the full checkout body;
- no credentials, tokens, cookies, authorization headers, or PII in logs, outbox, audit metadata, or errors;
- safe conflict/error messages only;
- retain global Auth/Tenant/Store/RBAC/CSRF behavior;
- preserve P0 secret, webhook, error, and audit hardening.

## Migration rules

After the schema proposal is approved:

- candidate schema first;
- format/validate candidate;
- review exact additive diff;
- update live schema;
- create one additive migration only;
- inspect generated SQL before any application;
- no `DROP`, destructive alter, backfill, `UPDATE`, `DELETE`, reset, or `db push`;
- do not apply the migration until the owner approves the exact command and local target;
- local target, if later approved, must be `localhost:5432/amos_dev/public` only.

If exact atomic idempotency or historical compatibility cannot be achieved additively, stop and report the blocker.

## Required tests

### Idempotency and concurrency

- same key + same payload returns the same order;
- same key + different payload conflicts;
- key scope is tenant/store isolated;
- two concurrent requests produce one order;
- database commit followed by Redis failure still replays;
- absent/invalid key fails according to the chosen API contract;
- no raw key/fingerprint in ordinary responses/logs.

### Order references

- concurrent allocations are unique;
- different stores cannot collide under the chosen format/constraint;
- failed transactions do not create ambiguous reuse behavior;
- deterministic operational ordering remains available.

### Commercial reconciliation

- product and variant snapshots persist exact order-time values;
- later catalog changes do not change returned order history;
- variant name/selected attributes persist;
- coupon discount is represented in stored totals;
- line totals reconcile to subtotal/discount/shipping/tax/total;
- free shipping is explicit;
- missing/negative/inconsistent pricing fails closed;
- DZD Decimal behavior and rounding are deterministic.

### Shipping snapshot

- HOME and STOP_DESK persist canonically;
- provider/rule selection is exact tenant/store scope;
- shipping amount/components/currency/version persist;
- legacy rules or another store's provider cannot be snapshotted;
- safe office reference persists only when validated;
- no secrets/raw provider payloads persist.

### Regression

- checkout;
- pricing pipeline;
- shipping pricing engine;
- orders;
- confirmation and fulfillment reads if touched;
- inventory behavior remains unchanged;
- operational state transitions remain unchanged.

Run safe targeted Jest suites, then:

```text
npm.cmd run build --workspace=@amos/api
npm.cmd run build --workspace=@amos/web   # only if web/read projections are touched
npx.cmd prisma validate --schema packages/database/prisma/schema.prisma
git diff --check
```

Do not run destructive E2E, reset, seed, `db push`, or broad auto-fix lint.

## Documentation

After implementation create/update:

`docs/p1/P1-9-ORDER-COMMERCIAL-INTEGRITY-SNAPSHOTS.md`

Record:

1. baseline;
2. schema proposal and owner approval;
3. models/fields/indexes/migration;
4. idempotency identity and atomicity;
5. order-number allocation;
6. line/order/shipping snapshot definitions;
7. money and reconciliation invariants;
8. legacy behavior;
9. security/tenant/store review;
10. files changed;
11. exact test suites/counts;
12. builds and Prisma status;
13. migration/database status;
14. deferred storefront/provider work;
15. HIGH/CRITICAL issues;
16. PASS/FAIL verdict.

## PASS criteria

P1-9 passes only if:

- committed orders are durably idempotent independently of Redis;
- concurrent order references cannot collide;
- product/variant selection remains historically intelligible after catalog mutation/deletion;
- stored discounts and item totals reconcile with the authoritative calculated total;
- shipping selection and amount are immutable and explainable;
- client price/state/provider injection remains impossible;
- tenant/store isolation holds under reads, writes, conflicts, and concurrency;
- legacy orders remain readable without fabricated backfill;
- no P0 state, inventory, COD, outbox, or security regression is introduced;
- only an approved additive migration is used;
- targeted tests, production API build, Prisma validation, and diff check pass;
- no new HIGH/CRITICAL issue remains.

## STOP conditions

1. **First mandatory stop:** after the exact Prisma proposal, before schema edits or migration generation.
2. Stop if a destructive migration or required backfill appears.
3. Stop if a second pricing/order ledger would be required.
4. Stop if atomic idempotency cannot be tenant/store scoped.
5. After approved implementation, tests, builds, validation, diff check, and documentation, stop for owner review.

Do not start Storefront Foundation, courier-account operations, theme/CMS, hook discovery, another batch, commit, or push.
