# EcomFlow and AMOS Architecture Comparison

## Executive assessment

AMOS is a TypeScript monorepo whose authoritative business behavior lives in NestJS services and Prisma/PostgreSQL, with Next.js as a client/SSR surface, Redis/BullMQ for acceleration and work scheduling, and a durable database outbox for committed domain events. EcomFlow is most valuable here as a catalog of concepts and failure modes—not as source code to transplant.

The strongest conclusion is architectural: AMOS already has the core boundaries that the EcomFlow review recommends rebuilding. Replacing them with WordPress-oriented storage, AJAX, source discovery, direct price input, or simple stock counters would be a regression. The high-value work is narrower: remove implicit product/store/warehouse choices, close two route-authorization gaps, consolidate the active courier path, and then add genuinely absent domains such as recovery and marketing event delivery.

No production implementation, Prisma schema, migration, database, seed, or runtime configuration was changed during this audit.

## Reference package status

The package is **not present** at `C:\Users\DELL\OneDrive\Documents\AMOS\research\ecomflow-reference\`. The source directory is readable at `D:\Projects\ecomflow-theme\research\ecomflow-reference\`, and all 18 expected documents were reviewed there without copying them.

Safest copy command for a separately approved task:

```powershell
if (Test-Path -LiteralPath 'C:\Users\DELL\OneDrive\Documents\AMOS\research\ecomflow-reference') { throw 'Destination already exists' }; Copy-Item -LiteralPath 'D:\Projects\ecomflow-theme\research\ecomflow-reference' -Destination 'C:\Users\DELL\OneDrive\Documents\AMOS\research\ecomflow-reference' -Recurse
```

This command was **not executed**.

## Actual AMOS domain map

Representative files are given to make the map reviewable; “tests” records the important focused specs found, not a claim that every legacy path is covered.

| Domain | API modules/controllers/services | Prisma/domain models | Web surfaces | Important tests/patterns | Maturity |
|---|---|---|---|---|---|
| Orders | `orders` controller/service/module; commercial-integrity helper | `Order`, `OrderItem`, `OrderAddress`; relations to operational states and snapshots | `/dashboard/orders`; operations detail | Orders service/controller/commercial-integrity specs; serializable creation and scoped reads | Strong foundation |
| Checkout | `checkout` controller/service; public storefront delegates to it | Durable idempotency fields on `Order`; customer/address/order writes | `/store/[storeId]/checkout`, cart and success | Checkout spec; server-normalized input; Redis only a hint | Strong foundation |
| Pricing | Pipeline, coupon/shipping modifiers, `PricingService` | Coupon models; Decimal order fields; rule/snapshot JSON | Checkout uses computed response | Pricing/modifier/shipping engine specs | Strong, residual number arithmetic |
| Products | Products controller/service, variant/media operations | `Product`, `ProductVariant`, categories, brands, collections, tags, attributes | Dashboard products/categories | Product spec; tenant filters and audits | **Partial: implicit store/warehouse** |
| Variants | Product/variant services and attribute joins | `ProductVariant`, `VariantAttributeValue`, `AttributeValue` | Product forms and public selector | Variant/order snapshot coverage | Strong after explicit product scope |
| Inventory | Inventory controllers/services/operations | `Warehouse`, `Inventory`, movements, adjustments, transfers, reservations | `/dashboard/inventory` | Operations and security specs; transactional evidence | Strong foundation |
| Shipping | Shipping module, manager, handoff, operations, pricing, retry, webhooks, provider registry | Provider/account/capability, rates/rules/quotes, shipment/history/package/item/address/job/label/pickup models | `/dashboard/shipping` | About 20 focused specs across manager, handoff, pricing, registry, HTTP, retry, webhook and scope | Strong current path; legacy overlap |
| Couriers | Neutral provider interface/registry and exact-account handoff | `ShipmentProvider`, `CourierAccount`, `ProviderCapability` | Operations can hand off to allowed provider | Mock provider and handoff specs | Foundation only; no verified live provider |
| Locations | Algeria Commerce Pack | Shared Wilaya catalog; rule/address location fields | Wilaya selectors; HOME/STOP_DESK | Algeria service spec | Wilaya strong; commune data absent by design |
| Customers | Customers and customer-operations controllers/services | `Customer`, `CustomerAddress`, order evidence | `/dashboard/customers` and detail | Customer operations/controller specs | Strong operational CRM, identity model partial |
| Abandoned checkout | No module | No models | None | None | Missing |
| Media | Media controller/service, image processor, storage | `Media`, `MediaVariant`, `MediaFolder`, `ProductMedia`; legacy `ProductImage` | Product/storefront media | Three media-focused specs | Strong product media; variant/RBAC gap |
| Marketing | Marketing controller/service; mock Meta connector under integrations | Pixel, campaign/ad/ad-set/creative/spend/conversion/audience/attribution models | `/dashboard/marketing/pixels` | Integration connector tests; no marketing service spec found | Config/analytics partial; event delivery missing |
| Analytics | Analytics dashboard and operational dashboard services | Aggregates Orders/financials/marketing/operational models | `/dashboard/analytics`, dashboard home | Dashboard service spec | Partial KPI contracts and store semantics |
| Import/export | No dedicated module/job | No import job/staging models | None found | None | Missing |
| AI | Config namespace only | App Runtime could host future integration | `/dashboard/ai` is Coming Soon | None | Missing by design |
| Storefront | Public throttled controller/service | Reads Store/Product/Media/Theme; delegates checkout | SSR `/store/[storeId]`, product, cart, checkout, success, sitemap, robots | Storefront controller/service specs | Strong MVP storefront |
| Themes | Storefront-theme module/service; typed validators/defaults | Store settings JSON carries validated theme contract | Theme editor and `ThemePageRenderer` | Theme service/controller specs | Strong typed sections; no translation catalogs |
| RBAC | Global Auth/CSRF/Tenant/Role/Permission/StoreAccess guards; shared permission metadata | Membership, role, permission, user-store access | Frontend action visibility plus backend authority | Many controller/security specs | Strong generally; route gaps remain |
| Tenant/store isolation | Explicit tenant context and store route checks in modern operational modules | Tenant/store foreign keys and compound indexes | `StoreContext` clears old-store state | Store-scope specs across shipping/operations | Strong pattern, inconsistent legacy adoption |
| Outbox/events | Outbox service/processor/module; App Runtime resolver | `OutboxEvent`, app definition/installation/subscription | No external delivery UI | Writer/processor/atomic transition specs | Strong durable internal foundation |
| COD | Operational transition service | `CodSettlement` and history | Exposed through order/operations reads | Operational-state specs | Strong canonical lifecycle |
| Returns | Returns controller/service/module | `OrderReturn`, `OrderReturnItem`; inventory movement on approved receipt | `/dashboard/returns` | Return service/controller and inventory regression specs | Strong and inspection-safe |
| Fulfillment | Fulfillment-center controller/service; canonical transition service | `OrderFulfillment`, `FulfillmentItem`, reservation links | `/dashboard/fulfillment` | Queue/action/security specs | Strong operational foundation |
| Confirmation | Confirmation-center controller/service; canonical transitions | `OrderConfirmation`, attempts/notes | `/dashboard/confirmation` | Service/controller/transition specs | Strong operational foundation |

## Verified strong areas that should not be rebuilt

| Capability | Status | Repository evidence | Comparison |
|---|---|---|---|
| Server-authoritative checkout | VERIFIED | `CheckoutService` accepts identifiers/location/mode, resolves scoped catalog, and delegates to server pricing/orders; DTO has no authoritative commercial totals | Stronger than EcomFlow's client/AJAX paths |
| Durable idempotency | VERIFIED | SHA-256 key hash, canonical request hash, scoped unique index and serializable order creation; Redis is optional acceleration | Already implements the recommended durable form |
| Immutable commercial snapshots | VERIFIED | Product/variant/SKU/selected attributes, line price, discount and shipping evidence persist on new orders | Do not replace with live catalog reads or post-meta |
| Shipping snapshot | VERIFIED | Delivery mode, amount, currency, location, provider/rule/line evidence, explicit-free source and deterministic quote fingerprint | Stronger and more auditable |
| Inventory ledger | VERIFIED | Movement/adjustment/transfer records plus authoritative balances | Do not copy simple stock counters |
| Inventory reservations | VERIFIED | Reservation records and fulfillment linkage; operations fail closed on missing attributable evidence | Stronger than EcomFlow's compatibility counter |
| Fulfillment evidence | VERIFIED | Item-level picked, packed and shortage quantities; canonical transitions and READY gate | Stronger domain separation |
| COD lifecycle | VERIFIED | EXPECTED → COLLECTED → UNSETTLED → READY_FOR_PAYOUT → SETTLED is independent of delivery | Prevents “delivered equals paid” conflation |
| Returns lifecycle | VERIFIED | Return state/history and item receiving/restock behavior; damaged/uninspected returns do not become available | Stronger safety boundary |
| Provider-neutral shipment architecture | VERIFIED | Neutral request/result/tracking/error types, explicit registry, canonical/raw status and exact-account handoff | Keep; consolidate legacy overlaps |
| Store isolation | VERIFIED WITH EXCEPTIONS | Modern routes use explicit store IDs, guard and tenant/store predicates; StoreContext prevents stale selection | Product, Marketing and Media exceptions need closure |
| RBAC | VERIFIED WITH EXCEPTIONS | Shared granular permissions and global permission guard; state mutations remain backend-authorized | Routes lacking metadata remain a gap |
| Customer CRM | VERIFIED | Store-scoped order history, delivery evidence, reliability metrics and duplicate-review candidates; `autoMerge: false` | Keep; evolve contact identity cautiously |
| SSR storefront | VERIFIED | Server-rendered store/catalog/product/theme pages plus sitemap/robots and server checkout | Strong MVP boundary |
| Typed themes/sections | VERIFIED | Versioned/validated tokens, templates, section union and renderer/editor | Stronger than arbitrary theme-executed code |
| Durable outbox | VERIFIED | Canonical envelope, transactional writes, leases, retries/dead-letter and App Runtime subscription resolution | Foundation for future recovery/marketing consumers |

## Where each architecture is stronger

### AMOS is already stronger

- Explicit relational, tenant-aware domain models instead of generic post/meta storage.
- Independent commerce, confirmation, fulfillment, shipment, COD and return state machines.
- Database-backed checkout idempotency and store sequence allocation.
- Immutable order, discount and shipping evidence.
- Transactional inventory movement/reservation evidence and return inspection safety.
- Explicit provider registry, encrypted credential use boundary, sanitized errors and durable retries.
- Persisted least-privilege App Runtime and transactional outbox.
- Global authentication/tenant/RBAC framework and modern explicit-store operational routes.
- SSR storefront with typed theme sections rather than theme-owned business execution.

### EcomFlow adds useful concepts

- Public order access through an opaque capability rather than a raw reference.
- A first-class abandoned-checkout/recovery aggregate with ownership and conversion attribution.
- A canonical browser/server marketing event ledger with one `event_id` and per-channel delivery attempts.
- Formal KPI definitions as contracts, not merely computed response fields.
- Staged, idempotent imports with row-level validation and reconciliation.
- Explicit provider manifest/capability conformance and location-mapping provenance.
- Variant-level media association and full image delivery policy.
- Translation catalogs beyond storing a locale/direction token.

### Recommendations that conflict with AMOS

- WordPress post/meta storage conflicts with Prisma domain ownership and query safety.
- Theme/plugin lifecycle hooks conflict with Nest services and canonical state transitions.
- Public AJAX/action checks conflict with guard + object-scope authorization.
- Client-provided totals conflict with authoritative pricing.
- Simple availability counters conflict with movement/reservation evidence.
- Source scanning and parallel provider implementations conflict with the explicit registry.
- Inline tracking scripts conflict with a future canonical consent/dedupe ledger.
- Source forks, unsigned updaters and embedded credentials conflict with monorepo and security controls.

Copying any of those patterns would weaken transactionality, tenant isolation, replay safety, secret handling, or maintainability.

## Verified gaps and precise implications

### Product management: explicit store and warehouse authority

This is the immediate defect. `ProductsService.getDefaultStoreId(tenantId)` selects the first tenant store; `getDefaultWarehouse(tenantId)` selects or creates an implicit warehouse. The controller is rooted at `products`, not a store-scoped route, and create input has no explicit store/warehouse selection. Reads and mutations are tenant-scoped, but that is insufficient once a tenant owns multiple stores.

**Severity: HIGH.** A merchant can create inventory-bearing catalog state in a store/warehouse they did not select. P1-15 correctly disables the old frontend create path, but backend ambiguity remains. P1-16 should require explicit `storeId`; validate StoreAccess; scope every product/media/variant query by tenant and store; require or deliberately omit a warehouse; and never create/select a warehouse as a side effect of product creation. This can likely be done without Prisma changes.

### Courier accounts, capabilities and provider mappings

AMOS has both a sound current foundation and architectural residue:

| EcomFlow concept | AMOS equivalent | Assessment |
|---|---|---|
| ShippingProvider | Provider interface plus persisted `ShipmentProvider` | Present |
| ProviderCapabilities | TypeScript `ProviderCapabilities` plus persisted `ProviderCapability` | Present, management/conformance partial |
| ShipmentRequest / ShipmentResult | Neutral interface and handoff request/result | Present |
| ShippingQuote | Shipping pricing engine and quote snapshot | Present |
| TrackingResult | Provider tracking result and canonical mapper | Present |
| ShippingError | Normalized provider/HTTP errors | Present |
| Provider registry | Explicit Nest registry | Present |
| Protocol adapter | Several historical adapter/driver/engine abstractions | Not justified as another layer today |
| Tenant/provider configuration | Encrypted `CourierAccount`, optional warehouse scope | Present, no complete safe management API/UI |
| Provider location mapping | Mapper registry and pickup-point concepts | Partial; ownership/version/provenance not complete |

`ShipmentHandoffService` is the desired boundary: exact tenant/store/order/warehouse/account/provider, READY fulfillment, idempotent shipment, and safe job creation. However, older adapters/drivers/engines and a legacy manager/config resolver coexist; some legacy calls may default to MOCK or tenant-only configuration. Before a real courier is added, inventory every active caller and make the P1-8 handoff path the only production creation boundary.

A generic “ProtocolAdapter” should **not** be added now. Create one only after at least two officially documented providers demonstrably share a transport/status contract. Otherwise it would be a third abstraction over unverified behavior.

Courier Accounts should be **NEXT, not immediate**: first fix product/store scope and contain authorization/parallel-shipping risks. Then add explicit store ownership (or an unambiguous store-via-warehouse contract), lifecycle/config APIs, capability conformance, encrypted secret references, account health, and provider-location mappings. No live API work should begin before official docs are reviewed.

### Abandoned checkout and recovery

No `CheckoutAttempt`, `AbandonedCheckout`, `RecoveryAttempt`, assignment, Recovered/Lost lifecycle, or recovery analytics exists.

Smallest AMOS-native design:

1. `CheckoutAttempt`: tenantId, storeId, opaque public-session hash, normalized safe cart/location/contact snapshot, consent evidence, state (`ACTIVE`, `ABANDONED`, `RECOVERED`, `LOST`, `EXPIRED`), lastActivityAt, abandonedAt, convertedOrderId, timestamps/version.
2. `RecoveryAttempt`: tenantId, storeId, checkoutAttemptId, actor membership, channel, bounded outcome/notes, occurredAt.
3. Optional assignment fields on the attempt, rather than a separate queue model for MVP.
4. Durable outbox events for state change; existing workflow/notification infrastructure may consume them later.
5. Conversion attaches atomically when canonical checkout succeeds. Raw public tokens are never stored; contact retention and messaging consent are explicit.

This requires a reviewed additive migration. It should reuse CRM/IAM/outbox, but not mutate orders or create a second checkout pricing path.

### Marketing events and channel delivery

Current MarketingPixel CRUD is configuration only. There is no `MarketingEvent`, `EventLedger`, shared `event_id`, browser/server dedupe or channel delivery ledger. MetaConnector is demonstrably a mock: it returns mock authentication/data, does not verify webhook signatures, and cannot serve as Meta CAPI. TikTok and Snap are labels/config choices, not Events API integrations.

Recommended architecture, not implementation:

```text
Storefront/browser + committed domain events
  → MarketingEvent (canonical, consent-aware, tenant/store scoped, stable eventId)
  → durable per-channel MarketingEventDelivery rows
  → Outbox/App Runtime resolves enabled installation + permission + subscription
  → verified platform adapter (Meta/TikTok/Snap)
  → sanitized attempt/result, bounded retry, dedupe
```

The canonical event should contain only allow-listed commerce evidence, hashed identifiers where required, source, consent basis, event version and timestamps. Use one server-issued event ID for browser/server representations; uniqueness must be tenant/store/source scoped. Channel deliveries need independent status/attempt/idempotency fields so one provider cannot block another. Secrets stay in encrypted AppSecretReference/Courier-style boundaries, never event JSON.

Before that work, Marketing routes need explicit `:storeId`, StoreAccessGuard/RBAC, and transactional ownership validation. Today `createPixel` accepts a query `storeId` without proving it belongs to the current tenant; this is HIGH.

### Media authority

AMOS already has an authoritative `Media` asset model (the semantic equivalent of `MediaAsset`), storage driver/path, SHA-256, MIME/size/dimensions/alt/metadata, derivatives, folders, soft deletion, ordered `ProductMedia`, and featured media. The service prevents deletion of referenced assets and the storefront prefers generated derivatives.

Gaps:

- no first-class `VariantMedia` relationship;
- legacy `ProductImage.variantId` coexists with the newer media graph;
- no explicit provenance/license/moderation fields;
- responsive delivery/cache policy is incomplete;
- MediaController lacks granular permission decorators, so tenant membership is broader than the desired manage-media role.

Do not create a second asset table. After RBAC closure, add one reviewed variant-media join and a compatibility read path; do not silently migrate legacy URLs.

### Analytics and KPI contracts

| KPI/group | Current source/formula | Scope/timezone/status treatment | Assessment |
|---|---|---|---|
| Total orders | Order count in operational dashboard | Explicit tenant/store; date behavior depends endpoint; all-state meaning not centrally declared | Real but definition incomplete |
| Awaiting confirmation | Confirmation records in pending state | Explicit tenant/store, canonical state | Strong |
| Confirmed | Canonical confirmation state | Explicit tenant/store | Strong |
| Fulfillment pending/ready | Canonical fulfillment state counts | Explicit tenant/store | Strong |
| Shipments created/delivered | Shipment count/canonical `DELIVERED` | Explicit tenant/store | Strong |
| Shortage count | Fulfillment items with `shortageQuantity > 0` | Explicit tenant/store; item vs order count needs a label contract | Real, label ambiguous |
| Revenue/order analytics | Order totals, exclusions vary by service | Some legacy `Order.status`; UTC range building; refund/return treatment not centralized | Partial |
| Spend/ROAS | MarketingSpend plus attributed Order totals | **Store filter scopes orders but not spend**; per-campaign ROAS emitted as `0` when spend link absent | Unsafe/ambiguous for store KPIs |
| Profit | Order financial records | Tenant/date; store and settlement semantics vary by endpoint | Partial |

Add a code-level `MetricDefinition` registry before expanding dashboards: stable key/version, description, source models, formula, currency/rounding, timezone/window semantics, tenant/store requirements, included/excluded canonical states, return/refund/COD treatment, and freshness. Metrics must fail unavailable rather than publish a plausible zero when source linkage is missing.

### Pricing and discount semantics

Snapshots and persisted total invariants are strong. A residual technical issue remains: parts of the pricing pipeline convert Prisma Decimal values to JavaScript numbers before rounding back to persisted Decimal. That is not an observed commercial-integrity failure in current DZD tests, but it should be eliminated before multi-currency or high-volume percentage/stacking work. A typed breakdown already exists through modifiers/snapshots; a versioned, decimal-only component ledger is an enhancement, not a replacement pricing engine.

### Import/export and AI

No general durable import pipeline was found. The eventual module should stage rows, validate without mutation, bind tenant/store explicitly, hash source rows for idempotency, apply bounded transactional batches, and expose reconciliation/error exports. It depends on P1-16; importing into an implicit “first store” is unacceptable.

AI is correctly absent as an operational capability. `AI_PROVIDER`/`AI_API_KEY` configuration and a Coming Soon page are not an architecture. Later work must use App Runtime definitions/installations/secrets plus explicit tool grants, object/store authorization, human approval for mutations, input/output redaction, per-tenant budgets and audit. It remains optional.

## Do-not-copy protection review

| Anti-pattern | AMOS protection | Analogous current risk / verdict |
|---|---|---|
| WordPress post_meta domain storage | Typed Prisma models and constrained snapshots | Protected; never turn JSON into mutable authority |
| Theme-coupled business logic | Nest services own lifecycle; theme renders typed pages | Protected |
| Duplicated platform forks | Monorepo/shared packages | Protected |
| Client-authoritative pricing | Server pricing and snapshots | Protected and tested |
| Sequential ID authorization | UUIDs and no public order lookup | Protected now; future T02 must use capability |
| Unsafe public AJAX endpoints | Public storefront controller is explicit, throttled and DTO-validated | Protected; public order capability still absent |
| Disabled TLS verification | Central HTTP client/security hardening | Protected |
| Raw provider error leakage | Error normalizers/sanitizers | Protected |
| Huge mixed-responsibility modules | Domain modules generally bounded | **Analogous risk:** Shipping surface is large and overlapping |
| Multiple competing shipping engines | Explicit current registry/handoff | **Analogous risk:** legacy adapters/drivers/engines/config manager coexist |
| Simple stock counters as authority | Ledger/reservation/movement evidence | Protected |
| Legacy updater/licensing | No such subsystem | Protected |
| Scattered tracking scripts | No active tracking runtime | Protected now; future ledger required |
| Hardcoded courier routing in checkout | Generic shipping pricing/provider dimension | Protected |
| Secrets in source | Encrypted secret references and narrow decryption | Protected in reviewed paths; do not add config fallbacks |
| Unverified bundled assets/data | Commune dataset is empty rather than fabricated | Protected; Wilaya/EcomFlow data provenance still needs documentation |

## High and critical findings

No **CRITICAL** issue was established from the reviewed code.

| Severity | Finding | Consequence | Required action |
|---|---|---|---|
| HIGH | Product creation uses first-store and implicit-warehouse fallback | Multi-store catalog/inventory can be created in an unintended scope | P1-16 explicit route/input/store access and deliberate warehouse choice |
| HIGH | MarketingPixel routes accept/query store scope without StoreAccess/RBAC/ownership proof | Cross-tenant/store relation injection or overly broad management | Store-scoped routes, guard, permissions and service ownership assertions before event delivery |
| HIGH | Parallel legacy/current shipping abstractions and fallback configuration | A noncanonical caller may bypass exact account/provider choice | Inventory active callers; make handoff the sole production creation boundary |
| HIGH | Media management lacks granular RBAC metadata | Any authenticated tenant member may have broader media mutation access than intended | Add explicit view/manage permissions and object ownership tests |
| HIGH | Marketing analytics mixes store-scoped orders with tenant-wide spend | Misleading ROAS/CAC and operational decisions | Formal KPI contracts and store-linked spend or explicit “tenant-wide” result |
| HIGH (latent) | No public order capability | Pressure to add an unsafe order-number lookup | Use opaque, expiring, scoped capability if/when self-service is built |

The last item is latent rather than an active exposure: AMOS currently fails closed by offering no public retrieval.

## Decision summary

- **Keep:** authoritative checkout/order/pricing/inventory/operational/outbox architecture.
- **Enhance:** courier-account management, provider/location metadata, media delivery, KPI contracts, customer identity evidence.
- **Rewrite into AMOS-native modules:** abandoned checkout, marketing event ledger, staged imports, variant-media relation, later AI tool boundary.
- **Reject:** EcomFlow runtime/provider code, datasets without provenance, WordPress storage/hooks/AJAX, client totals, inline tracking, updater/licensing, source discovery and parallel shipping implementations.
- **Immediate gate:** P1-16 Product Management UX & Explicit Store Scoping remains the correct next implementation batch.
