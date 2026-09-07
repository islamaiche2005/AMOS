# EcomFlow Concepts: AMOS Adoption Plan

## Planning principles

This plan is ranked from the actual AMOS baseline `404cd014c787af7ec0c6aed0fc9b3c7d535250ef`, not from EcomFlow's theoretical waves.

1. Fix ambiguous ownership before adding volume or integrations.
2. Reuse AMOS's canonical services, durable outbox, App Runtime, RBAC and Prisma models.
3. Add one authoritative path per domain; retire or quarantine overlapping legacy paths.
4. Treat EcomFlow as research. No runtime code, provider behavior, dataset, asset, updater or credential configuration is copied.
5. Every schema-bearing batch gets a review-only Prisma gate, then a separately approved local apply gate.
6. Real courier and marketing adapters require verified official documentation, test accounts and explicit owner approval.

## Ranked implementation roadmap

| Rank | Batch | Why now | Dependencies | Existing AMOS components reused | EcomFlow treasures used | Schema impact | Security risk | Estimated implementation scope | Suggested GPT-5.6 effort |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | **P1-16 Product Management UX & Explicit Store Scoping** | Removes a confirmed HIGH first-store/implicit-warehouse defect and unblocks safe imports/catalog growth | P1-15 StoreContext, StoreAccessGuard, product/inventory services | Product/variant/media services, warehouse and inventory operations, shared permissions | T06, T07, T35, T39; reject T29/T42 | **NONE expected**; stop if explicit relation capability is missing | High: cross-store creation/IDOR and unintended inventory location | Medium: store-scoped routes/DTOs/services/tests plus usable product UI; no business-model rewrite | **High** |
| 2 | **P1-17 Object Authorization & Shipping-Path Containment** | Closes Marketing/Media RBAC/store gaps and prevents legacy shipping paths becoming an integration bypass | P1-16 explicit scope conventions | Global guards, permissions metadata, audit, P1-8 handoff, registry | T09, T10, T12, T29, T31, T45, T46 | NONE expected | High: object authorization and provider-account bypass | Medium: guarded routes, ownership assertions, active call-graph tests, deprecation boundaries | **High** |
| 3 | **P1-18 Courier Account, Capability & Location-Mapping Operations** | Makes the existing provider-neutral handoff administrable without yet integrating a courier | P1-17 canonical path; verified provider metadata policy | `CourierAccount`, `ShipmentProvider`, `ProviderCapability`, EncryptionService, App Runtime, handoff | T09–T15; reject T26/T28/T30 | **POSSIBLE/REQUIRED review** for explicit store ownership and mapping provenance/version | High: encrypted credentials, exact account/store, no fallback | Large: internal APIs/UI, health/capabilities, mapping model, conformance specs; still no network adapter | **High** |
| 4 | **P1-19 Abandoned Checkout & Recovery Foundation** | Largest missing core merchant workflow; improves conversion using existing CRM without weakening checkout | P1-16; consent/retention decision; canonical checkout/order idempotency | Storefront, CheckoutService, CRM, IAM assignment, outbox/workflow | T16, T34, T36, T37 | **REQUIRED** additive attempt/recovery persistence | High: public token, contact/consent, agent IDOR and retention | Large: reviewed schema, capture/expiry/conversion, recovery queue/actions/analytics | **High** |
| 5 | **P1-20 KPI Contract & Store-Safe Analytics** | Prevents misleading metrics before dashboards/marketing automation expand | Canonical state definitions; explicit product/store scope | Dashboard, analytics, finance, operational states, shipping and returns | T20, T38 | NONE expected | Medium/High: misleading cross-store spend/revenue data | Medium: metric definition registry, store-safe queries, timezone/status/refund tests, unavailable semantics | **High** |
| 6 | **P1-21 Public Order Capability & Customer Self-Service Read** | Enables safe receipt recovery/tracking without exposing order IDs/numbers | Key rotation/expiry policy; P1-8 shipment summaries | Storefront throttling, Orders read projections, hashing, audit | T02, T44 | POSSIBLE; prefer revocable hashed capability if product needs revocation | High: public IDOR, replay and enumeration | Medium: capability issue/verify/revoke, minimal PII projection, rate limits and tests | **High** |
| 7 | **P2-1 Canonical Marketing Event Ledger** | Establishes browser/server dedupe and consent before any vendor script or CAPI work | P1-17 authorization, P1-20 metric definitions, consent policy | Outbox, App Runtime, encrypted secrets, storefront/order events | T19, T20, T33, T48 | **REQUIRED** event and per-channel delivery persistence | High: PII, consent, dedupe, replay, credentials | Large: event contract/ledger/delivery worker; no live vendor adapter initially | **High** |
| 8 | **P2-2 Staged Import/Export Pipeline** | Needed for merchant onboarding at scale, but only after catalog scope is unambiguous | P1-16, job/retention policy | Workflow/queues, outbox, products/customers/orders validation | T21, T41, T43 | **REQUIRED** import job, row/result/checkpoint persistence | High: CSV injection, tenant/store target, replay and partial apply | Large: upload/stage/validate/preview/apply/reconcile/export errors | **High** |
| 9 | **P2-3 Variant Media & Media Delivery Hardening** | Completes the existing strong media graph without duplicating it | P1-17 Media RBAC; authority/deprecation decision | Media, ProductMedia, StorageService, Sharp derivatives | T17, T18, T40 | **REQUIRED** only for VariantMedia/provenance chosen at review gate | Medium: cross-store attachment, deletion, content validation | Medium: one join, compatibility projection, responsive delivery/cache policy | **Medium** |
| 10 | **P2-4 Verified Provider Adapter Pilot** | Validates the current courier boundary against one real contract after account/mapping controls exist | P1-18; official docs, sandbox credentials, legal/operational review | Handoff, HTTP client, retry, mapping, webhook security, outbox | T09–T15; reject T26/T28/T31/T46 | NONE expected; stop if provider requires missing durable evidence | High: external mutation, secrets, webhook authenticity | Large, provider-specific and separately gated | **High** |
| 11 | **P3-1 Translation Catalog & Measured Storefront Performance** | Improves reach/quality after merchant core and security are stable | Copy/localization policy; hosting metrics | Typed theme locale/direction, SSR, media derivatives | T18, T23, T24 | NONE expected | Low/Medium: tenant-safe caches and translated security copy | Medium: catalog framework, key migration, budgets, cache invalidation and measurement | **Medium** |
| 12 | **P3-2 AI Tool Authorization Foundation** | Optional differentiator; unsafe before explicit tool/object grants and stable core operations | App Runtime, audit, cost budgets, human approval policy | AppDefinition/Installation/permissions/secrets/subscriptions, outbox | T22, T33 | POSSIBLE | High: prompt injection, data exfiltration, cross-tenant action and spend | Large: tool registry/grants/policy/audit first; no autonomous business mutations | **High** |
| 13 | **P3-3 Offers/Upsell Evidence** | Revenue optimization only after pricing, analytics and public capability contracts settle | P1-20/P1-21, storefront UX decision | Pricing pipeline, snapshots, idempotent order actions | T04, T05, T38 | **REQUIRED likely** | Medium: unauthorized price mutation and misleading consent | Medium/Large depending post-purchase behavior | **High** |

## Immediate batch: P1-16 definition

P1-16 should remain the next implementation batch.

### Required outcomes

- Replace tenant-only `/products` ownership decisions with an explicit store boundary following current route conventions.
- Require `storeId` in every product list/detail/create/update/delete/media/variant operation where the affected product belongs to a store.
- Validate tenant ownership and UserStoreAccess before service work; never accept browser tenantId.
- Remove `getDefaultStoreId()` and every first-store fallback from product operations.
- Do not auto-select or auto-create a warehouse during product creation.
- Either require an explicit accessible warehouse for an initial stock action, or create the catalog item with no stock and route inventory receipt through canonical inventory operations.
- Scope referenced category/brand/collection/tag/media/variant records to the same tenant/store according to their actual ownership model.
- Preserve the existing Product/Variant/Media and inventory ledger models—no second catalog or stock path.
- Make the product page usable under the current StoreContext, with stale old-store data cleared on selection changes.
- Add negative cross-tenant/cross-store and “no fallback” tests, then run product, inventory, storefront, checkout and order regressions.

### Explicit non-goals

- No import pipeline.
- No automatic warehouse provisioning.
- No direct inventory counter edits.
- No Prisma change unless discovery proves the current Product/Warehouse fields cannot express the approved behavior.
- No courier, marketing, AI or broad design work.

## Security closure batch details

P1-17 is deliberately second because it should establish a reusable modern route pattern:

```text
authenticated tenant context
  → explicit :storeId
  → StoreAccessGuard
  → named RBAC permission
  → service-level tenant + store + object predicate
  → allow-listed response / sanitized audit
```

Apply it to MarketingPixel and Media management. In Shipping, identify which controllers/services can create shipments or choose configuration. Production creation must converge on `ShipmentHandoffService`; compatibility readers may remain, but legacy default-MOCK/default-config writers must not be reachable as an alternative creation authority.

## Courier sequencing decision

Courier Accounts are important but **not the immediate next batch**. AMOS already has enough neutral architecture that another abstraction will not create merchant value. The next courier work should make the existing persistence and handoff safely configurable:

1. explicit tenant/store/account ownership;
2. encrypted secret write/update and redacted reads;
3. provider capability conformance;
4. account enable/suspend/health lifecycle;
5. versioned provider-location mappings with provenance;
6. exact account selection at handoff;
7. only then, one officially verified provider adapter.

No “ProtocolAdapter” base class is approved by this analysis. Revisit it only if two real verified APIs share the same protocol, authentication, error and status contracts. Sharing HTTP primitives is already supported by the existing client.

## Abandoned checkout implementation outline

The minimal batch should use one attempt aggregate rather than duplicate “cart” and “lead” truth:

```text
public opaque session capability (hash persisted)
  → CheckoutAttempt ACTIVE
  → activity timeout/explicit exit
  → ABANDONED
  → assigned recovery attempts
  → RECOVERED with convertedOrderId | LOST | EXPIRED
```

- Capture only the minimum cart/location/contact evidence needed for recovery.
- Keep server pricing authoritative; recovery never stores a trusted client total.
- Re-price at checkout and clearly disclose changes.
- Use existing Order idempotency for conversion and attach the result atomically.
- Keep consent basis, retention/expiry and agent assignment explicit.
- Emit durable events through the outbox; external messages remain a separate, authorized consumer.

## Marketing event sequencing

Do not start with Meta/TikTok/Snap SDK snippets. Start with a vendor-neutral contract:

1. Canonical `MarketingEvent` with stable server-issued `eventId`, tenant/store, type/version, occurrence/source, consent and safe identity evidence.
2. Unique scoped event identity for browser/server dedupe.
3. `MarketingEventDelivery` per destination with independent idempotency, lease, attempts, retry/dead-letter and sanitized response metadata.
4. Outbox consumer resolves eligible enabled App Runtime installation/subscription and permission.
5. Browser projection and server delivery share the same event ID.
6. Each live adapter is separately gated by official docs and test credentials.

Existing MarketingPixel records should become configuration references, not the event ledger. The mock MetaConnector must remain visibly non-production.

## Analytics contract sequencing

Formalize the small operational set first:

- orders created;
- awaiting/confirmed confirmation;
- fulfillment pending/ready;
- shipments created/delivered;
- orders/items with shortage;
- paid/settled COD separately;
- gross sales, discounts, shipping, returns/refunds and net revenue.

Each metric needs: stable key/version, exact source, formula, `[start,end)` window, store timezone, tenant/store scope, included canonical states, return/refund/COD treatment, currency/rounding, freshness and unavailable behavior. Do not return `0` when a required join such as campaign spend is absent.

## MVP simplification

### CORE MVP

- Store and explicit staff access
- Products/variants/media basics
- Inventory ledger, reservations and warehouse operations
- Orders and server-authoritative checkout/pricing
- Confirmation
- Fulfillment and shipment handoff
- Shipping pricing and one safely configured courier path
- Returns and COD lifecycle
- Customers/CRM operations
- SSR storefront and typed themes
- Basic, formally defined operational analytics

### NEXT

- P1-16 product/store/warehouse authority
- Object authorization and shipping-path containment
- Courier account/capability/location management
- Abandoned checkout/recovery
- KPI contracts
- Public order capability/self-service read

### LATER

- Canonical marketing event ledger and verified platform delivery
- Staged import/export
- Variant media/provenance and responsive delivery hardening
- Translation catalogs and measured performance budgets
- A second verified courier and only then potential shared protocol adapter

### DEFER / OPTIONAL

- AI tools and automation
- Advanced offers/post-purchase upsells
- TikTok/Snap/Meta live delivery until consent, ledger and official API reviews are complete
- Marketplace/billing expansion
- Arbitrary third-party code execution
- EcomFlow updater/licensing or any source/runtime copy

## Cross-batch stop gates

- **Prisma:** stop before schema edits; provide exact additive proposal and migration/backfill semantics.
- **External providers:** stop until target, official documentation, credentials handling and webhook verification are reviewed.
- **Data:** no EcomFlow dataset or asset enters AMOS without provenance, licensing and integrity review.
- **Security:** explicit tenant/store/object scope, no first-resource fallback, no raw secrets/errors and bounded work are mandatory.
- **Architecture:** use existing canonical state machines, inventory ledger, pricing, order idempotency, outbox and App Runtime.
- **Quality:** focused tests, API/web builds as touched, Prisma validation when relevant, and `git diff --check` before owner review.

## Recommended owner decision

Approve **P1-16 Product Management UX & Explicit Store Scoping** as the immediate next implementation batch. Keep its first implementation step read-only, with an explicit requirement to prove that no Prisma change is necessary before edits. Queue P1-17 security/path containment immediately afterward, before Courier Accounts or any new public/integration surface.
