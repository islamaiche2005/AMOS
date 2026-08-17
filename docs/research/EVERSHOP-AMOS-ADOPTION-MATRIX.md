# EverShop → AMOS Adoption Matrix

**Status:** Proposed architecture gate

**Date:** 2026-08-17

**AMOS baseline:** `d6accefdce32bcd82ad146b137a91fdbef23884c` (`main`)

**EverShop study:** `research/platforms/evershop/00-overview.md` through `16-final-summary.md`

## Scope and evidence

All 17 reports were present and read in full. Findings below preserve the study's distinctions:

- **Observed** means the report ties the behavior to source, migrations, DOM, or a running EverShop 2.2.1 instance.
- **Inferred** means the report identifies an architectural implication without an end-to-end mutation test.
- **Recommendation** means the study proposes a future design; it is not treated as observed EverShop behavior.
- **Security finding** means a source-review finding, not a penetration-test result.

AMOS was assessed from current source at the baseline above. Previous AMOS reports were not treated as authority. The research package was already untracked when this gate began and was not altered.

## Classification key

- **A — ALREADY STRONGER IN AMOS**
- **B — ALREADY PRESENT / NO ACTION**
- **C — PARTIALLY PRESENT / IMPROVE**
- **D — MISSING / HIGH VALUE**
- **E — NOT APPROPRIATE FOR AMOS**
- **F — DEFER**

## Executive decision

EverShop's strongest transferable lessons are not its Express/GraphQL/file-discovery mechanics. They are:

1. immutable commercial snapshots before public-storefront scale;
2. clear contribution contracts for extensions;
3. separation of quote-time shipping from fulfillment-time carriers;
4. structured storefront composition, themes, and publishable content;
5. SSR-first public commerce and SEO.

AMOS is already stronger in multi-tenant/store isolation, explicit RBAC, Algeria commerce semantics, separate operational state machines, COD settlement, durable outbox mechanics, secret encryption, and fulfillment/return safety. It should retain those foundations.

The immediate gate is **P1-9 — Order Commercial Integrity & Snapshot Hardening**. The old courier-account operations proposal is no longer first. Public storefront work follows after the order record is durable, internally consistent, and idempotent.

## Adoption matrix

| EverShop pattern | Evidence from study | Current AMOS state | Gap | Class | Adopt? | Priority | Recommended AMOS implementation | Risk |
|---|---|---|---|---|---|---|---|---|
| 1. Convention-based modular discovery | Observed: file-based routes, middleware, modules, extensions, priorities, bootstrap discovery | NestJS modules are explicitly imported in `AppModule`; provider/workflow registries use DI registration | No uniform contribution manifest/discovery for compiled internal modules | C | Selectively | P2 | Keep Nest compile-time composition; add typed, manifest-declared contributions and startup validation. Do not scan/execute arbitrary tenant code | Convention magic, startup-order errors, code-execution surface |
| 2. Composable GraphQL schemas | Observed: storefront/admin schemas aggregate extension SDL and resolvers | AMOS has REST/Nest controllers and no GraphQL runtime | No current need that justifies another public API surface | E | No | REJECT | Keep DTO-validated REST and Next server fetching. Reconsider only for a measured storefront composition need | Authz complexity, query-cost abuse, duplicate contracts |
| 3. Ordered middleware/pipelines | Observed: ordered route middleware and processors | `PricingPipeline`, shipping execution pipeline, guards/interceptors, and workflow registries already exist | Registration is domain-specific and sometimes static | B | Retain | P2 | Standardize typed participant ordering only inside domains that need it; no global Express-style middleware convention | Order ambiguity and invariant bypass |
| 4. Hookable domain services | Observed: before/after hooks around product/order/shipment services | No general hook registry. AMOS instead has narrow registries, pricing modifiers, workflows, EventEmitter, and outbox | Safe pre-commit extension seam is incomplete | C | Yes, narrowly | P2 | Later add typed policy/enrichment hooks at approved seams; durable post-commit work must remain outbox-based. Hooks may not bypass canonical state machines or tenant/store checks | Transaction extension, latency, non-determinism |
| 5. Durable asynchronous events | Observed: PostgreSQL event table + subscriber process; retry/DLQ sophistication unclear | `OutboxEvent` has claim leases, retries, backoff, dead-lettering, tenant/store envelope, and atomic operational-transition writes | Dispatcher is currently a no-op and durable coverage is limited to operational transitions | C | Yes | P1 | Preserve AMOS outbox; connect dispatcher to eligible App Runtime subscriptions and widen canonical event coverage deliberately | Duplicate delivery, handler isolation, operational lag |
| 6. Composable checkout calculations | Observed: computed cart fields/processors, shipping quote fingerprint + TTL snapshot | AMOS already uses ordered pricing modifiers and `ShippingRateEngine`; checkout rejects client prices/status | Quote identity/snapshot and final persisted commercial reconciliation are incomplete | C | Yes, targeted | P1 | Keep current pipeline. Add durable request/quote identity and persist the exact calculated result; do not port EverShop's Cart DataObject | Money drift and duplicated calculation paths |
| 7. Immutable order snapshots | Observed: order/address/item/shipping snapshots survive catalog mutation/deletion | AMOS snapshots names, SKU, barcode, quantity, prices, totals, currency, address, mode, and shipping amount | `variantName` is not written at creation; selected attributes/options are not snapshotted; coupon discount is not included in stored `discountTotal`; no order-time shipping-selection snapshot; quote snapshot is shipment-only and unused | C | **Yes** | **P1** | Next batch: atomic immutable line/discount/shipping/request snapshots plus reconciliation invariants | **Historical corruption and storefront rework** |
| 8. Payment provider registry | Observed: payment factories register/validate available methods | Commerce payments define `PaymentProvider` but hardwire `ManualPaymentProvider`; SaaS billing has a separate factory | No commerce payment registry or eligibility contract | C | Later | P2 | Add a commerce-only registry when a verified local/online method exists. Do not reuse SaaS billing providers or duplicate ledgers | Mixing platform billing with merchant payments |
| 9. Shipping provider/carrier registry | Observed: quote-time `ShippingProvider` separated from fulfillment-time `Carrier` | AMOS separates store shipping pricing from shipment handoff, and P1-8 hardened `ShippingProviderRegistry`/`ShippingManager` | Legacy shipping engines/drivers/mappers coexist and need eventual consolidation; live adapters remain unverified/fenced | A | Retain/consolidate | P1 | Treat P1-8 manager/registry as canonical handoff seam; no new registry. Retire dormant parallel paths only under a separate compatibility review | Duplicate submissions and provider ambiguity |
| 10. Extension/app architecture | Observed: extensions add routes, schemas, components, migrations, events, crons, providers | Persisted App Runtime has definitions/installations, lifecycle, least-privilege grants, encrypted secrets, health, subscriptions, and exact tenant/store scope | It has no artifact loader, UI-extension registry, executable contribution contract, or delivery dispatcher | C | Yes, safely | P2 | Extend manifests with versioned, allowlisted contribution declarations; load trusted build-time packages only. Never execute arbitrary tenant-uploaded code | Supply-chain and arbitrary-code execution |
| 11. Storefront SSR architecture | Observed: React SSR MPA, route-specific hydration, public catalog/checkout | Next.js App Router provides SSR capability, but AMOS web contains a marketing root and authenticated dashboard only | No public store resolution, catalog/product/cart/checkout routes or safe public APIs | D | **Yes** | P1 | Build a store-resolved Next SSR storefront after P1-9; use explicit host/slug mapping, store-safe public projections, and server metadata | Cross-store leakage, cache poisoning, SEO duplication |
| 12. Theme system | Observed: component precedence, theme manifests, three-way content upgrade | Cairo/Inter, RTL root, design tokens, and store settings exist; no storefront theme/runtime model | No store-scoped theme tokens, layouts, sections, versions, or upgrade protocol | D | Yes, after storefront | P1 | Start with constrained store-scoped design tokens and typed sections; avoid path-based arbitrary component override | Tenant isolation and upgrade conflicts |
| 13. CMS/page builder | Observed: widgets, placements, drafts, overlay, undo/redo, publish, rollouts | No CMS/page/theme/section/widget persistence or editor | Entire capability missing | F | Structurally, later | DEFER | After storefront composition stabilizes, add typed sections, drafts, preview, atomic publish, locale and store scope. No arbitrary scripts/HTML | Very large scope, XSS, preview isolation |
| 14. SEO foundation | Observed: SSR, URL rewrites/redirects, canonical/hreflang, localized routing | Product/category/collection models carry SEO fields; root has static metadata | No public pages, canonical routing, per-store metadata, sitemap, robots, redirects, or hreflang | C | Yes with storefront | P1 | Build SEO into public route contracts from day one; avoid a disconnected SEO subsystem | Duplicate URLs and tenant hostname errors |
| 15. Catalog/product storefront composition | Observed: listing, cards, filters, product detail, media, variants, recommendations/widgets | Admin catalog/product models and media are substantial | No public catalog projection or product UX; categories are tenant-scoped rather than store-scoped | D | Yes | P1 | Store-safe public catalog API/read model and SSR pages; decide taxonomy ownership before exposing multi-store catalogs | Cross-store taxonomy/content leakage |
| 16. Checkout storefront UX | Observed: contact/address/shipping/payment/order summary with registry validation | Algeria checkout API is server-authoritative, idempotency-keyed in Redis, phone/Wilaya/mode normalized, and uses canonical pricing | No public cart/checkout UI; no durable idempotency record; commune remains typed text; office selector absent | D | Yes after integrity gate | P1 | Arabic-first mobile checkout using existing API after durable order integrity; never accept prices/state | Duplicate orders, conversion regressions |
| 17. Extension lifecycle | Observed: bootstrap priority; theme install/upgrade state; SemVer and three-way merge | App installations support enable/suspend/uninstall/history/health/reinstall and active uniqueness | No package compatibility, activation transaction, artifact provenance, upgrade/rollback contract, or migrations policy | C | Later | P2 | Add signed artifact/version compatibility and declarative migration review; preserve installation history | Failed upgrades and supply-chain risk |
| 18. Configuration discovery | Observed: node-config + settings + extension/theme schemas and generated admin forms | Validated env configuration, store JSON settings, app manifests, and explicit Nest modules exist | No typed manifest schema for UI/providers/hooks; configuration is fragmented | C | Yes, incrementally | P2 | Versioned JSON-schema-like manifest sections for trusted contributions and admin rendering; secrets remain references | Schema drift and secret misclassification |
| Shipping quote fingerprint/TTL | Observed: cart snapshot reused while fingerprint and TTL remain valid | Shipping pricing is deterministic and server-authoritative | No durable quote identity or expiry on an order-time selection | C | Yes | P1 | Add to order commercial snapshot; do not introduce client-authoritative rate IDs | Stale price acceptance |
| Theme content lifecycle | Observed: manifest validation, draft/live separation, conflict-preserving upgrade | No equivalent because no theme/content runtime exists | Missing, but not a prerequisite for first public catalog | F | Later | DEFER | Reuse the principles—stable IDs, draft/live split, atomic publish—not the path-override implementation | Content loss and rollback complexity |
| Algeria reference/checkout semantics | Study confirms EverShop has 48 Wilaya, no communes, no Arabic/RTL | AMOS has 58-Wilaya Commerce Pack, phone normalization, DZD, HOME/STOP_DESK, COD/confirmation/fulfillment | Authoritative commune/office datasets and storefront UX remain | A | Retain | P1 | AMOS remains source of truth; add datasets only from authoritative evidence | Bad courier mapping |
| Operational state/COD/returns | Study finds EverShop COD and returns operationally shallow | AMOS has separate confirmation, fulfillment, shipment, COD, and return state persistence and guarded transitions | Broader operations continue, but foundation is stronger | A | Retain | P1 | Never collapse states into a single order status or treat delivery as COD settlement | Financial/inventory corruption |
| Order numbering/idempotency | Study confirms EverShop order-number race and missing place-order key | AMOS requires a checkout key but caches success only in Redis; `Store.nextOrderSeq` exists but `OrdersService` uses timestamp + random | Durable retry window and collision risk remain | D | **Yes** | **P1** | Atomically reserve store sequence and persist tenant/store request key + fingerprint with order | **Duplicate orders / unique constraint failures** |

## Specific AMOS questions

### A. Module system

AMOS does **not** need EverShop-style filesystem discovery. NestJS explicit imports provide compile-time visibility, dependency injection, and reviewable startup composition. Blind convention discovery would conflict with the current least-privilege App Runtime and increase arbitrary-code risk.

What is useful is a smaller developer-experience layer: a typed contribution manifest for trusted, build-time modules (providers, pricing policies, durable event handlers, and future UI sections), deterministic priority, duplicate rejection, and startup compatibility validation. The manifest should describe capabilities; it must not become a tenant-controlled code loader.

### B. Hooks

AMOS has extension points but not a general safe domain-hook model:

- present: pricing modifiers, shipping/provider registries, workflow action/trigger/condition registries, Nest events, outbox events, App Runtime subscriptions;
- missing: a typed and governed pre-commit policy/enrichment contract.

If added later, hooks should exist only at:

1. **pricing participant registration** — pure/ordered and server-authoritative;
2. **order pre-commit validation/enrichment** — transaction-aware, deterministic, bounded, tenant/store scoped, no external calls;
3. **shipment/provider capability resolution** — through the existing canonical registry;
4. **post-commit reactions** — durable outbox subscriptions, not in-process callbacks.

Hooks must not directly change canonical operational states, inventory balances, COD settlement, tenant/store scope, or authorization.

### C. Events

AMOS has the stronger durability substrate: transactional writes, canonical envelopes, tenant/store propagation, lease recovery, bounded attempts, backoff, and dead-letter state. EverShop offers broader convention-based subscriber discovery but the reports could not establish equally rich retry/dead-letter behavior.

AMOS must not regress to ephemeral events for critical work. The current gaps are that `OUTBOX_DISPATCHER` is a no-op and only operational transitions write durable events. A later batch should connect the outbox to eligible App Runtime subscriptions and expand event coverage deliberately. `EventEmitter` remains suitable only for ephemeral internal reactions.

### D. Checkout

EverShop does not justify replacing AMOS checkout architecture. AMOS already has an ordered `PricingPipeline` and authoritative `ShippingRateEngine`, and rejects client prices and state. Valuable ideas to adopt are shipping quote fingerprint/expiry and exact order-time result snapshots.

The urgent problem is persistence, not pipeline composability: Redis-only replay cannot close the DB-commit/cache-write failure window, and persisted discount/line/shipping details do not fully reconcile with the calculated context.

### E. Order snapshots

Current strengths:

- `OrderItem` stores product name, SKU, barcode, quantity, unit price, total and currency;
- optional product/variant relations use `SetNull`, preserving the order item;
- `Order` stores subtotal, shipping, discounts/tax fields, total and currency;
- `OrderAddress` stores customer/delivery fields, normalized phone, Wilaya reference, commune value and instructions;
- delivery mode and selected store shipping provider ID are stored.

Confirmed gaps and mutable-reference risks:

1. `OrderItem.variantName` exists but `OrdersService.create` does not populate it.
2. Selected variant attributes/options are not snapshotted; current color/size/name can change or the relation can become null.
3. `CouponModifier` writes `couponDiscount`, while order creation persists only `pricingContext.discountTotal`; the stored discount can disagree with the stored total.
4. Order items are rebuilt from current variant price rather than copied from the final calculated line context; future line promotions can make item totals disagree with the order.
5. The chosen shipping rule/provider display/service/office/quote version and component breakdown are not snapshotted on the order. `ShippingQuoteSnapshot` is shipment-only and has no current creation usage.
6. Order details read current Wilaya labels and current provider metadata through relations; IDs remain stable, but display history is mutable.
7. Checkout replay is Redis-only; a committed order followed by cache failure can be created again.
8. `Store.nextOrderSeq` is unused; timestamp-plus-random numbering can collide under concurrency.

These are the basis of the next batch.

### F. Provider registries

AMOS already has the canonical shipping seam selected in P1-8: `ShippingProviderRegistry` + `ShippingManager` for fulfillment handoff, with store pricing separate. Do not add another registry. Dormant engines/drivers/mappers should be consolidated only after compatibility review.

Commerce payments are less mature: `PaymentProvider` exists, but `PaymentsService` directly injects the manual provider. SaaS billing has a different factory and must not be reused for merchant-order payments. A commerce payment registry is deferred until a verified payment integration exists.

### G. Storefront maturity

| Capability | Current state |
|---|---|
| Public store resolution | Missing; store slug is tenant-unique, and there is no host/domain resolver |
| Public catalog/listing | Missing; catalog/product controllers are authenticated admin APIs |
| Product detail | Missing |
| Cart | Missing |
| Checkout UI | Missing; the backend Algeria checkout endpoint exists |
| SSR/server rendering | Next.js App Router capability exists, but only landing/dashboard routes use it |
| SEO metadata | Model fields and root static metadata exist; no public per-store pages |
| Canonical URLs | Model fields exist; no public canonical route policy |
| Sitemap/robots | Missing |
| Theme/layout | Admin design system and global RTL exist; no store-scoped storefront theme |
| Page sections | Missing |
| Store branding | Store logo/settings exist, but no public composition/runtime |
| Arabic RTL | Global HTML is `ar`/RTL with Cairo; public commerce components do not exist to validate |
| Mobile | Dashboard is responsive enough to build; public commerce is absent |

Verdict: AMOS has a storefront-capable framework, not a storefront. This is a major P1 gap, but it should follow the order-integrity gate.

### H. CMS/page builder

EverShop's structural ideas are valuable: typed widgets, stable placement IDs, draft/live separation, preview overlay, atomic publish, audit history, and staged rollouts. Copying the implementation now would be premature. AMOS first needs public route/store resolution and a constrained theme/section contract. The future builder must be store/tenant and locale scoped, RTL safe, CSP safe, and must reject arbitrary scripts/code.

### I. App/extension model

AMOS is safer: explicit installation scope, lifecycle history, active uniqueness, least-privilege grants, encrypted secret references, health, and event subscriptions. EverShop has better developer ergonomics: contribution discovery, boot priority, route/component/provider registration, and theme upgrade protocol.

Adopt the ergonomics only for trusted packages: signed/provenanced artifact, compatible manifest version, declarative contributions, duplicate checks, deterministic priority, migration review, and explicit enablement. Preserve AMOS's refusal to execute arbitrary third-party code.

## Algeria-first filter

Recommendations were rejected or deferred when they weaken any of the following:

- tenant and explicit store scope;
- 58-Wilaya Commerce Pack as the sole reference source;
- future authoritative commune/office mapping rather than fabricated data;
- Arabic RTL and mobile-first checkout;
- COD confirmation, collection, payout, and settlement separation;
- canonical fulfillment/shipment/return state machines;
- HOME/STOP_DESK canonical modes;
- role-specific owner/employee permissions;
- provider-neutral courier contracts;
- future AI and Shopify import through durable, scoped events and immutable records.

GraphQL composition, arbitrary file discovery, runtime code upload, path-based theme overrides, automatic production migrations, and unsigned webhooks are therefore rejected for current AMOS.

## Security comparison

| EverShop study finding | AMOS status | Current-source conclusion |
|---|---|---|
| Production session cookie not secure | FIXED | AMOS access/refresh cookies are `httpOnly`, `secure` in production and `sameSite=lax`; refresh cookie path is restricted |
| Weak default cookie secret | FIXED | `JWT_SECRET` is required by validated environment configuration; no fallback is present |
| Missing CSRF | FIXED | Global `CsrfGuard` protects unsafe methods; login is explicitly exempt and auth cookies remain SameSite |
| Payment/integration secrets returned in plaintext | FIXED | App secrets and integration credentials encrypt before persistence and ordinary API views omit plaintext; narrow connector-use decryption remains server-side |
| GraphQL document validation bug | NOT APPLICABLE | AMOS has no GraphQL runtime |
| Missing GraphQL depth/complexity limits | NOT APPLICABLE | No GraphQL endpoint exists |
| Missing Helmet/CSP/HSTS | CONFIRMED | Web has several static security headers, but API bootstrap has no Helmet/CSP/HSTS policy and web lacks CSP/HSTS |
| Cart UUID bearer capability | NOT APPLICABLE | AMOS has no public Cart API/model yet |
| Per-process memory rate limiter | CONFIRMED | Nest throttling is configured without a shared store; production horizontal scale needs Redis/WAF policy |
| MIME-only upload trust | POSSIBLE | Media validation/transform flow exists, but a dedicated magic-byte/malware review was outside this gate |
| GET page-builder write side effect | NOT APPLICABLE | AMOS has no page builder |
| Order number race | CONFIRMED | `nextOrderSeq` exists but creation uses timestamp plus a three-digit random suffix |
| Missing durable place-order idempotency | CONFIRMED | Redis success cache is useful but does not atomically commit with the order |
| Unsigned courier webhooks | FIXED for P1-8 path | Shipping webhook service requires account/signature, fails closed when verification is unavailable, scopes tracking by tenant, deduplicates, and stores a safe payload; unverified adapters are fenced |
| Raw secret/request logging | FIXED for reviewed paths | HTTP logging records method/path/status only; persisted errors and audit/outbox metadata are sanitized |
| Stub payment webhook verification | POSSIBLE latent risk | SaaS billing Stripe/Paddle stubs return `true`, but no billing webhook controller is wired. They must remain non-production until implemented and reviewed |

The two confirmed infrastructure gaps—security headers and shared rate limiting—should remain tracked, but neither is the immediate architecture dependency ahead of storefront order correctness.

## Roadmap reassessment

Ranking considers dependency, business value, architectural leverage, Algeria relevance, implementation risk, and rework caused by delay.

| Rank | Candidate | Dependency | Value / leverage | Algeria relevance | Risk | Delay/rework judgment |
|---:|---|---|---|---|---|---|
| 1 | **Order Commercial Integrity & Snapshot Hardening** | Existing checkout/pricing/orders | Very high: every channel and downstream operation consumes orders | High: COD, shipping selection, HOME/STOP_DESK and localized delivery history | Medium | Delaying creates permanently incomplete orders and forces storefront/import rewrites |
| 2 | Storefront Foundation | Rank 1 | Very high business value | Very high | High | Should begin immediately after commercial records are safe |
| 3 | Courier Accounts & Shipping Providers Operations (old P1-9) | Verified provider contracts/adapters | High operational value | Very high | Medium | UI now would manage accounts that the new production handoff deliberately cannot invoke; safe to follow provider evidence or storefront core |
| 4 | Theme / Storefront Composition Foundation | Public storefront route/data contract | High leverage for multi-store branding | High, especially RTL | High | Premature before public pages and store resolution |
| 5 | SEO Foundation | Public storefront routing | High acquisition value | Medium/high for Arabic/French | Medium | Must be built into storefront, not as an isolated subsystem |
| 6 | Module / Hook Extension Foundation | Stable domain boundaries and event dispatch | Medium/long-term leverage | Medium | High | Broad hooks before stable storefront/order seams would freeze the wrong contracts |
| 7 | CMS / Page Builder Foundation | Storefront + theme + locale model | High later | Medium | Very high | Largest premature scope; high security/content-migration risk |

## Exactly one next batch

### P1-9 — Order Commercial Integrity & Snapshot Hardening

**Goal:** Make checkout-to-order persistence collision-safe, durably idempotent, immutable, and arithmetically reconcilable before public storefront traffic or imported channels create more orders.

**Why now:** Current source confirms missing/incorrect commercial facts at the system-of-record boundary. Once an order exists, later catalog/provider/coupon changes must not rewrite history. Public storefront and Shopify import would multiply the cost of fixing this later.

**Why before other candidates:** Storefront, courier operations, integrations, finance, AI, and analytics all depend on correct orders. Courier-account UI cannot activate unverified production adapters. Themes/CMS/SEO depend on a storefront. Hooks should not freeze unstable order contracts.

**Likely modules/files:**

- `apps/api/src/modules/checkout/checkout.service.ts` and tests
- `apps/api/src/modules/orders/orders.service.ts`, DTOs and tests
- `apps/api/src/modules/pricing/**` and tests
- `apps/api/src/modules/shipping/pricing/**` where a normalized calculation result is produced
- order operational read models if projections need new snapshot fields
- `packages/database/prisma/schema.prisma` and one additive migration, subject to an owner Prisma gate
- `docs/p1/P1-9-ORDER-COMMERCIAL-INTEGRITY-SNAPSHOTS.md`

**Prisma expected:** Yes. Likely additive nullable fields/models for legacy compatibility and a durable tenant/store idempotency constraint. The implementation must first produce an exact schema/migration proposal and stop for owner approval.

**Risk:** Medium. The work touches the canonical order transaction and money invariants, but its scope is bounded and testable.

**Expected tests:** concurrent order-number allocation, same-key same-payload replay, same-key different-payload conflict, DB-commit/cache-failure replay, cross-tenant/store keys, variant/attribute snapshot retention, coupon discount reconciliation, line/order total reconciliation, shipping snapshot retention, legacy-row compatibility, checkout tamper rejection, and pricing/order regressions.

**Estimated scope:** Medium.

The Codex-ready implementation specification is in `docs/p1/NEXT-BATCH-AFTER-EVERSHOP-REVIEW.md`.
