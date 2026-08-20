# P1-10 — Storefront Foundation

## 1. Baseline

- Branch: `main`
- Baseline commit: `e2087083b5d68eed3143ec1d0b0a04fcdfcd67d7`
- P0 closed; P1-1 through P1-9 approved before this batch.
- Seventeen pre-existing untracked EverShop research files under `research/platforms/evershop/` were left untouched and unstaged.

## 2. Readiness-gate findings

The current schema already contains active stores, tenant-relative store slugs, store settings/logo fields, public product visibility, variants and attributes, categories, collections, media, inventory, pricing, Algeria location data, and the P1-9 commercial order snapshots/idempotency fields. No persisted cart is present, and none is required for this local-cart foundation.

The gate found no Prisma blocker. It also found that store slugs are unique only inside a tenant and that no verified custom-domain mapping exists. A bare slug therefore cannot be public identity authority. The existing authenticated `StoreAccessGuard` also treats a route parameter named `storeId` as a staff authorization target, so the anonymous API intentionally uses `:publicStoreId` and resolves ownership internally.

## 3. Store resolution

The canonical foundation URL uses the explicit Store UUID: `/store/:storeId`. The public API uses `/api/v1/public/storefront/:publicStoreId`. `StorefrontService` resolves exactly that active, non-deleted store and derives its tenant server-side. There is no first-store lookup, browser-supplied tenant, or cross-store fallback. Missing, inactive, and deleted stores return the same safe unavailable result.

Custom domains and globally unique public handles remain deferred. This route is safe for development and foundation use because the UUID is globally unambiguous; it is not presented as the final branded URL design.

## 4. Route architecture

Public Next routes:

- `/store/:storeId` — SSR store home and catalog
- `/store/:storeId/products/:slug` — SSR product detail
- `/store/:storeId/cart` — store-bound local cart
- `/store/:storeId/checkout` — Algeria COD checkout
- `/store/:storeId/success` — session-scoped confirmation receipt
- `/store/:storeId/sitemap.xml` — bounded dynamic product sitemap
- `/store/:storeId/robots.txt` — storefront crawl policy

Public API routes:

- `GET /api/v1/public/storefront/:publicStoreId`
- `GET /api/v1/public/storefront/:publicStoreId/catalog`
- `GET /api/v1/public/storefront/:publicStoreId/products/:slug`
- `GET /api/v1/public/storefront/:publicStoreId/wilayas`
- `GET /api/v1/public/storefront/:publicStoreId/sitemap`
- `POST /api/v1/public/storefront/:publicStoreId/checkout`

`/login`, `/dashboard`, and existing `/api` behavior are unchanged. Middleware now explicitly permits only `/store/*` in addition to the existing public/auth paths.

## 5. Public catalog

The catalog query requires the resolved tenant and store, `ProductVisibility.PUBLIC`, and `deletedAt = null`. Pagination defaults to 12 and is capped at 24. Ordering is deterministic: `publishedAt DESC`, `createdAt DESC`, then `id ASC`. Search is bounded to 100 characters. Category and collection filters retain tenant scope while product membership retains store scope.

The response is an explicit projection: product identity/slug, name, description, safe media, category/brand, minimum active-variant display price, DZD, and a conservative availability boolean. It excludes tenant IDs, cost price, raw inventory quantities, supplier data, internal metadata, and raw Prisma records.

## 6. Product detail

The detail query repeats the public tenant/store/visibility boundary. It exposes safe media, public text/SEO fields, active real variants, compare-at price where present, normalized attribute/value choices, DZD, and only `available`/`unavailable`. SKU, barcode, cost price, warehouse quantities, and internal metadata are not returned.

The selected client variant is always one of the server-projected variant IDs. Checkout revalidates product, variant, store, visibility, quantity, inventory, and authoritative price.

## 7. Cart architecture

No Cart model exists. P1-10 uses a versionable local browser cart containing only product/variant identifiers, display names/image, cached display unit price, and bounded quantity. It is stored under `amos:storefront-cart:<storeId>`.

An active-store marker clears the previous store cart on a store change. Hydration begins empty, so prior-store rows do not flash. Cart lines are capped at 50 and quantity at 100. Cached prices are explicitly non-authoritative and are never submitted to checkout.

## 8. Checkout integration

The public controller accepts a dedicated allow-listed DTO with customer/delivery fields and product/variant/quantity lines only. The route store is authoritative; neither `storeId` nor `tenantId` exists in the body DTO. Pricing, discounts, shipping, stock validation, totals, snapshots, order sequence, and state initialization remain in `CheckoutService`/`OrdersService`.

`CheckoutService` is exported for reuse and now accepts an optional actor. Anonymous request hashing uses a stable `ANONYMOUS_STOREFRONT` context, while audit/outbox actor IDs remain absent instead of using a fake user record. The raw idempotency key is still hashed and P1-9 PostgreSQL uniqueness remains the durability authority; Redis remains an optional accelerator.

Coupon code is now passed through the existing canonical pricing path after trimming/uppercasing. The browser never supplies a shipping amount, discount, subtotal, total, order number, rate ID, status, or tenant identity.

## 9. Algeria-specific behavior

The storefront is Arabic/RTL first, displays DZD, uses all 58 canonical Algeria Commerce Pack Wilayas, supports only `HOME` and `STOP_DESK`, and preserves COD-first copy. The existing phone normalizer remains authoritative. No commune dataset was invented: commune remains the approved bounded typed-text boundary.

Because an authoritative courier-office dataset is not available, STOP_DESK collects an address/reference for confirmation rather than claiming an office mapping. Provider selection is not exposed to anonymous clients in this foundation.

## 10. P1-9 integration

Public checkout calls the existing P1-9 canonical creation path. DB-backed store-scoped idempotency, transactional `Store.nextOrderSeq`, immutable product/variant/attribute snapshots, authoritative discounts, shipping snapshot/fingerprint, and durable `order.created.v1` outbox behavior are retained. Redis failure cannot create a second order.

One isolation hardening was added to the existing order inventory evidence lookup: inventory must now belong to an active, non-deleted warehouse for the explicit tenant/store. This prevents public checkout from accepting inventory held by another store in the same tenant.

## 11. SSR

Store home and product detail are Next.js App Router server components. Public commerce data access is kept in `storefront-api.ts`, not visual components. Dynamic routes render on demand with no shared cross-store cache. Cart and checkout interaction are isolated client components.

## 12. SEO

Store and product metadata are generated from persisted store/product content. Product OpenGraph fields and minimal Product/Offer JSON-LD are included only from canonical name, description, media, brand, price, currency, and derived availability. Ratings, reviews, GTIN, and fabricated claims are absent.

Cart, checkout, and success are `noindex`. A bounded 5,000-product public sitemap and store-specific robots route were added. Custom-domain/canonical generation is intentionally deferred; a persisted canonical URL is used only when it is a safe HTTP(S) URL.

## 13. Branding foundation

The store name, safe logo URL, and two constrained six-digit hex colors can come from existing store settings. Invalid values fall back to teal/amber defaults. Commerce data is separate from presentation so a later typed P1-11 theme/section system can replace presentation without rewriting checkout.

The visual foundation is restrained and mobile-first: warm neutral surface, teal authority color, amber delivery accent, Cairo typography, squared operational cards, and a receipt-like order summary. This is functional groundwork, not the final visual review.

## 14. Security

- Store and tenant are resolved server-side from an explicit UUID.
- Anonymous routes use `publicStoreId`, avoiding authenticated `StoreAccessGuard` semantics.
- Route-level Nest throttling is active: 60 requests/minute generally, 10 checkout attempts/minute.
- POST checkout is CSRF-exempt because it has no authenticated-session authority; it is allow-listed, rate-limited, and durably idempotent.
- DTOs bound string lengths, page size, cart size, and quantity.
- Safe URLs allow only root-relative, HTTP, or HTTPS values.
- Public projections exclude tenant, settings JSON, cost, inventory quantities, SKU/barcode, secrets, raw provider data, and customer records.
- The success page reads a receipt from the same browser session; neither the internal order ID nor an anonymous order lookup endpoint is exposed, preventing order IDOR.
- API errors use the existing global safe exception projection; the UI shows a generic fallback if no safe message is available.

## 15. Legacy/current limitations

- Store slugs are tenant-relative; production custom-domain/handle mapping is not modeled.
- No authoritative commune or courier-office dataset exists.
- Media delivery depends on configured storage public URLs; unsafe URLs are omitted.
- Availability is boolean and checkout remains final authority; no quantity promise is exposed.
- Local carts do not synchronize across browsers/devices.
- Customer accounts, online payment, reviews, recommendations, localization switching, and saved addresses are not part of P1-10.

## 16. Files changed

Exactly 35 P1-10 files are modified or new:

```text
apps/api/src/app.module.ts
apps/api/src/modules/checkout/checkout.module.ts
apps/api/src/modules/checkout/checkout.service.spec.ts
apps/api/src/modules/checkout/checkout.service.ts
apps/api/src/modules/checkout/dto/checkout-request.dto.ts
apps/api/src/modules/orders/orders.service.ts
apps/api/src/modules/storefront/dto/storefront.dto.ts
apps/api/src/modules/storefront/storefront.controller.spec.ts
apps/api/src/modules/storefront/storefront.controller.ts
apps/api/src/modules/storefront/storefront.module.ts
apps/api/src/modules/storefront/storefront.service.spec.ts
apps/api/src/modules/storefront/storefront.service.ts
apps/api/src/modules/storefront/storefront.types.ts
apps/web/src/middleware.ts
apps/web/src/styles/globals.css
apps/web/src/types/storefront.ts
apps/web/src/lib/storefront-api.ts
apps/web/src/components/storefront/CartPageClient.tsx
apps/web/src/components/storefront/CheckoutForm.tsx
apps/web/src/components/storefront/OrderSuccess.tsx
apps/web/src/components/storefront/ProductCard.tsx
apps/web/src/components/storefront/ProductPurchase.tsx
apps/web/src/components/storefront/StorefrontCartLink.tsx
apps/web/src/components/storefront/StorefrontCartProvider.tsx
apps/web/src/app/store/[storeId]/layout.tsx
apps/web/src/app/store/[storeId]/loading.tsx
apps/web/src/app/store/[storeId]/error.tsx
apps/web/src/app/store/[storeId]/page.tsx
apps/web/src/app/store/[storeId]/products/[slug]/page.tsx
apps/web/src/app/store/[storeId]/cart/page.tsx
apps/web/src/app/store/[storeId]/checkout/page.tsx
apps/web/src/app/store/[storeId]/success/page.tsx
apps/web/src/app/store/[storeId]/sitemap.xml/route.ts
apps/web/src/app/store/[storeId]/robots.txt/route.ts
docs/p1/P1-10-STOREFRONT-FOUNDATION.md
```

No Prisma schema or migration file changed.

## 17. Tests and exact counts

Final targeted regression command covers storefront, checkout, orders, pricing modifiers/service, shipping pricing engine/rules, and Algeria Commerce Pack.

- Test suites: **12/12 PASS**
- Tests: **148/148 PASS**
- Snapshots: 0

No new frontend test framework was introduced; the maintained Next production build performs TypeScript and route compilation.

## 18. API build

`npm.cmd run build --workspace=@amos/api`: **PASS**.

## 19. Web build

`npm.cmd run build --workspace=@amos/web`: **PASS**. All storefront pages, sitemap, and robots routes compile as dynamic App Router routes. Three pre-existing hook-dependency warnings remain in `OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader`; none is a P1-10 regression.

## 20. Prisma status

`npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**.

## 21. Migration status

Prisma resolved only to PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`. `prisma migrate status` reports **17 migrations found; database schema is up to date**. Docker Desktop and the existing AMOS PostgreSQL/Redis containers were started only to perform this required read-only check.

## 22. Database changes

No Prisma schema, migration, seed, repair, backfill, or application data write was performed as part of validation. No migration command was run. The public storefront implementation requires no database change.

## 23. Deferred P1-11 theme work

Typed theme tokens, section manifests, draft/live publish, preview, layout composition, versioning, and upgrade/rollback semantics remain P1-11 work. Arbitrary scripts, file-path overrides, and third-party code execution are not introduced.

## 24. Remaining storefront work

Production domain verification, canonical host mapping, authoritative commune/office data, content sections, richer catalog filters, product recommendations, customer accounts, cross-device carts, payment methods, accessibility/visual audit, and browser E2E remain deferred.

## 25. HIGH/CRITICAL findings

No new HIGH or CRITICAL issue was found. The missing production domain mapping is a known architectural limitation, not a cross-store bypass because UUID resolution is explicit. The prior same-tenant cross-store inventory lookup risk was closed by store-scoping the warehouse relation.

## 26. Verdict

**PASS**

P1-10 provides deterministic store resolution, safe public catalog/product projections, a store-bound cart, an Arabic Algeria checkout connected to the P1-9 canonical order path, SSR/SEO foundations, rate limiting, tenant/store isolation, passing regressions/builds, valid/up-to-date Prisma state, and no unapproved schema/database change.
