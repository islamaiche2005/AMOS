# AMOS P1-11 — Typed Theme & Sections Foundation

## 1. Baseline

- Branch: `main`
- Baseline commit: `79f7ae8d49797e714645881cc606dcdbdeefe751`
- P1-10 storefront foundation: present and preserved.
- Seventeen pre-existing untracked EverShop research files under `research/platforms/evershop/` were treated as out of scope and left untouched.

## 2. Pre-implementation readiness verdict

**READY WITHOUT PRISMA CHANGES.** `Store.settings` is an existing store-owned JSON persistence boundary and can safely hold one bounded, versioned `storefrontTheme` namespace. A new theme table would add migration and query complexity without a P1-11 requirement that needs relational querying. App Runtime configuration was rejected because it belongs to installed app instances, not the first-party store presentation contract.

## 3. Existing P1-10 architecture discovered

P1-10 already provided explicit UUID store routes, safe public store/catalog/product projections, server-authoritative checkout, cart/checkout/success pages, SEO metadata and JSON-LD, bounded catalog queries, and public rate limiting. Its hard-coded header, hero, product grid, and footer were presentation concerns suitable for replacement. Its checkout, pricing, product scope, cart, order receipt, sitemap, and robots boundaries remain authoritative.

## 4. Persistence architecture

The persisted namespace is:

```text
Store.settings.storefrontTheme
```

Writes:

- require authenticated tenant context and explicit `storeId`;
- resolve an active, non-deleted store with `id + tenantId`;
- strictly validate and normalize the complete v1 document;
- preserve every sibling key in `Store.settings`;
- run at `SERIALIZABLE` isolation;
- use `updatedAt` optimistic matching so a stale editor cannot silently overwrite a concurrent settings change;
- audit only schema/source/section identifiers, not full content or sibling settings.

No first-store fallback exists.

## 5. Theme schema

`StorefrontThemeV1` contains only:

- `themeSchemaVersion: 1`;
- allowlisted locale and consistent direction;
- bounded design tokens;
- exactly six known page-template keys;
- ordered, typed, versioned sections;
- ordered, typed, versioned link/CTA blocks.

The API never returns raw `Store.settings` through the public storefront or theme-management response.

## 6. Theme tokens

The v1 token surface is deliberately small:

- brand: `primary`, `accent`, `surface`, `text` as six-digit hex colors;
- font: `SYSTEM_ARABIC`, `SYSTEM_SANS`, or `SERIF_DISPLAY`;
- base size: `COMPACT`, `COMFORTABLE`, or `SPACIOUS`;
- radius: `NONE`, `SMALL`, or `MEDIUM`;
- content width: `STANDARD` or `WIDE`;
- section spacing: `COMPACT`, `COMFORTABLE`, or `SPACIOUS`.

Contrast validation requires readable white action text, readable surface/body text, and visible accent/surface contrast. There is no arbitrary font URL, CSS, class name, style object, script, or executable expression.

## 7. First-party section registry

The API owns one registry with, for each section:

- canonical type;
- schema version;
- allowed page templates;
- exact setting keys;
- allowed block types;
- maximum block count.

The management UI consumes a safe registry projection. The renderer uses a closed TypeScript switch; an arbitrary database value cannot select code dynamically.

## 8. Initial section types

The first-party v1 registry provides:

- `HEADER`
- `HERO`
- `PRODUCT_GRID`
- `TEXT`
- `BANNER`
- `FOOTER`

Every settings object rejects unknown fields. Text and array sizes are bounded. Images and links pass dedicated safe-value validation.

## 9. Block model

Blocks have stable IDs, a fixed version, a known `LINK` or `CTA` type, and a small settings object. Blocks cannot nest, recurse, execute code, carry arbitrary metadata, or exceed the per-section registry limit. Link labels are bounded; CTA variants are only `PRIMARY` or `SECONDARY`.

## 10. Page-template model

The six explicit templates are:

- `HOME`
- `PRODUCT`
- `CATALOG`
- `CART`
- `CHECKOUT`
- `SUCCESS`

Each template is limited to 20 sections, must keep exactly one enabled `HEADER` first and one enabled `FOOTER` last, and can use only sections allowed by the registry for that page.

## 11. Default and fallback behavior

Stores without a saved theme receive a complete Algeria-first default containing all six section types on the home/catalog composition where appropriate. Existing safe P1-10 primary/accent settings are considered, but inaccessible legacy color choices fall back to accessible defaults.

An invalid or unknown future persisted version does not crash the public storefront: public reads use the safe default, while the authenticated editor receives a non-sensitive warning. No invalid configuration is partially interpreted.

## 12. Homepage composition

The P1-10 hard-coded home presentation now renders from the `HOME` template. The default order is header, hero, product grid, text, banner, and footer. The product-grid section consumes the one already-scoped catalog response. Its configured item limit becomes the server-side public catalog ceiling, so the browser cannot request more products than the theme intends.

## 13. Product composition slots

The canonical product detail, variants, pricing, availability, cart-add action, metadata, and JSON-LD remain unchanged. The product core is injected immediately before the validated template footer. Theme sections can surround the core but cannot replace or mutate it.

## 14. Cart and checkout constraints

Cart, checkout, and success continue using the P1-10/P1-9 client and server commerce components. The typed renderer only provides the safe shell around those components. Cart storage, Wilaya selection, shipping calculation, pricing, idempotency, order snapshots, order totals, and checkout submission were not moved into the theme system.

## 15. Minimal admin UI

`/dashboard/storefront-theme` provides:

- explicit current-store selection through `StoreContext`;
- safe token controls;
- locale/direction selection from an allowlist;
- homepage section list;
- enable/disable for non-shell sections;
- move up/down;
- edit known settings and existing typed blocks;
- add allowed first-party section types;
- remove non-shell sections;
- save/publish with bounded loading, success, and safe error states;
- a link to the currently persisted public storefront.

There is no drag-and-drop builder, raw JSON editor, arbitrary HTML field, draft preview token, autosave, or unpublished data exposure.

## 16. RBAC

The current granular permission equivalents are:

- theme view: `settings.read`;
- theme manage: `settings.manage`.

The protected controller uses `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard`; global guards remain in force as defense in depth. A new permission data seed/migration was intentionally avoided. Backend authorization is final even when the navigation link is visible.

## 17. Tenant and store isolation

- Tenant identity comes only from authenticated request context.
- `storeId` is explicit in every management route.
- Store lookup includes both tenant and store IDs.
- `StoreAccessGuard` enforces membership/store access.
- Safe section links may target only a local anchor or the same explicit `/store/{storeId}` path.
- Cross-store links, traversal paths, and arbitrary tenant IDs fail closed.
- Public catalog/product queries retain their existing resolved tenant/store filters.

## 18. Versioning and validation

The server is the validation authority. It rejects unknown root, token, template, section, block, and setting fields; unsupported versions; unknown types; inconsistent locale/direction; invalid IDs; duplicate IDs; oversized documents; unbounded arrays; invalid colors; unsafe URLs; invalid ordering; and inaccessible contrast. The full serialized theme is capped at 64 KiB.

## 19. Media and link safety

Media accepts only root-relative paths or HTTP(S) URLs without embedded credentials. CTA/navigation links accept only a valid local anchor or a normalized route under the same current store. `javascript:`, protocol-relative URLs, credentials, path traversal, encoded traversal, cross-store paths, raw HTML, event handlers, scripts, provider configuration, and secrets are rejected or structurally impossible.

## 20. RTL and future LTR

The default is `ar-DZ` with `RTL`. The v1 contract also allowlists `fr-DZ` and `en-DZ` with `LTR`; inconsistent pairs fail validation. The storefront root derives `lang` and `dir` from the validated contract, and new theme CSS uses logical inline/block properties. Full French/English copy translation remains deferred.

## 21. SSR and data loading

Section composition is rendered by server components. The product grid reuses one safe catalog response instead of making a request per section. Product and checkout data continue through their existing central server fetches. No section can submit arbitrary query filters, tenant IDs, store IDs, or API endpoints.

## 22. SEO preservation

P1-10 metadata, product canonical/OpenGraph fields, safe JSON-LD, per-store sitemap, and robots behavior remain in place. Theme text is rendered as escaped React text and is never inserted using raw HTML. Cart, checkout, and success remain non-indexable.

## 23. Commerce authority preservation

The theme system does not own catalog visibility, variant availability, prices, shipping, discounts, inventory, cart validation, checkout normalization, idempotency, order creation, order state, confirmation, fulfillment, or shipment state. Those boundaries remain server-authoritative and unchanged.

## 24. Files changed

API:

- `apps/api/src/app.module.ts`
- `apps/api/src/modules/storefront/*` (module, service, types, focused service tests)
- `apps/api/src/modules/storefront-theme/*` (types, registry, validator, DTO, service, controller, module, tests)

Web:

- P1-10 store layout/home/product/cart/checkout/success routes
- `apps/web/src/components/storefront-theme/ThemePageRenderer.tsx`
- `apps/web/src/components/settings/storefront-theme/StorefrontThemeEditor.tsx`
- `apps/web/src/app/dashboard/storefront-theme/page.tsx`
- storefront/theme API and type definitions
- dashboard navigation and storefront CSS tokens

Documentation:

- `docs/p1/P1-11-TYPED-THEME-SECTIONS-FOUNDATION.md`

No EverShop research file was modified.

## 25. Tests

Focused API regression command covers theme service/controller/validation, public storefront service/controller, and canonical checkout service.

- Suites: **5/5 PASS**
- Tests: **56/56 PASS**
- Coverage includes defaults, persistence merge, transaction boundary, stale-write conflict, tenant/store scope, RBAC metadata, future-version fallback, strict fields/types/versions, safe media/links, traversal rejection, size bounds, page shell invariants, contrast, RTL/LTR pairing, product-grid catalog ceiling, P1-10 public projection, and checkout authority.

## 26. Production builds

- API production build: **PASS**
- Web production build: **PASS**
- The web build reports three pre-existing hook dependency warnings outside P1-11 (`OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader`); no P1-11 build warning or failure was introduced.

## 27. Prisma and database status

- `schema.prisma`: unchanged.
- New migration: none.
- Database write/backfill/seed: none.
- Prisma validation: PASS.
- Migration status: the command resolved only to `localhost:5432 / amos_dev / public`, then could not connect because the local Docker daemon was not running. Starting the existing local PostgreSQL container was attempted but Docker Desktop itself was unavailable. No migration was created or applied. The last approved baseline remains 17 applied migrations; live status was **not re-verified in this run**.

## 28. Deferred work

- drag-and-drop page building;
- arbitrary third-party sections or code execution;
- app-provided UI extensions inside public templates;
- draft/revision history, scheduled publishing, preview tokens, and rollback UI;
- custom domains and domain verification;
- managed media picker/upload inside the theme editor;
- full French/English copy and locale-specific typography review;
- collection-specific product-grid configuration beyond existing safe public catalog query dimensions;
- advanced accessibility/visual QA across merchant-selected palettes;
- analytics-driven section experimentation.

## 29. Risks and final verdict

No new HIGH or CRITICAL issue was found. `Store.settings` is a whole-document JSON field, so concurrent sibling updates are protected with serializable isolation plus optimistic `updatedAt`, but future high-frequency independent settings writers may justify a dedicated revisioned model. The v1 editor publishes immediately and therefore intentionally exposes no unpublished preview path. The local migration-status recheck remains an infrastructure-only limitation; it does not affect P1-11 because Prisma and migration files are unchanged and schema validation passed.

**Final verdict: PASS**
