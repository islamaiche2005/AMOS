# P1-16 — Product management with explicit store and warehouse scope

## 1. Baseline

- Branch: `main`
- Baseline commit: `397e1a07122355faf7b2464eca28b3d557f4d9d5`
- The 17 pre-existing files under `research/platforms/evershop/` remained untracked and untouched.
- `research/ecomflow-reference/` was read only. No EcomFlow or WordPress/PHP implementation was copied.

## 2. EcomFlow treasures adopted

- T06/T07: a merchant-facing Product → Variant → price/stock workflow, adapted to AMOS domain services.
- T17: product media as an ordered relationship, reused through the existing `ProductMedia`/`Media` projection only.
- T35: explicit inventory-management affordances with warehouse context.
- T39: bounded catalog reads and compact operational summaries.
- The EcomFlow anti-pattern guidance was retained: no `post_meta`-style storage, browser-authoritative price, direct quantity counter, PHP/AJAX pattern, or theme-coupled product logic.

## 3. Current AMOS product architecture

- `Product` remains tenant/store-owned and uses the existing `ProductVisibility` values.
- `ProductVariant` remains the SKU/barcode/DZD Decimal price authority.
- Existing Product/Variant, media, Storefront, Checkout, P1-9 order snapshot, and P1-13 Inventory models are reused.
- No Prisma schema, migration, database structure, or duplicate inventory ledger was introduced.

## 4. Removed first-store fallback

Baseline `ProductsService.getDefaultStoreId()` called `store.findFirst({ where: { tenantId } })`; `create()` then silently used that store. All Product and Variant controller routes now require `:storeId`, the tenant remains server-derived, and every service lookup validates the explicit tenant/store pair.

## 5. Removed implicit-warehouse fallback

Baseline `ProductsService.getDefaultWarehouse()` selected the first tenant warehouse and created `Default Warehouse` if none existed; Product creation then created a zero Inventory row in it. Both behaviors were removed. Product creation creates only Product/default Variant records. Stock receiving is exposed only through the existing canonical P1-13 receipt endpoint with an explicit `warehouseId`.

## 6. Security fixes

- Product/Variant routes use `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard`.
- Store, Product, Variant, media-link, Inventory, and Warehouse lookups are scoped by explicit identifiers and tenant/store ownership.
- There is no Owner/Admin StoreAccess bypass.
- Missing or cross-store objects fail closed.
- DTOs bound names, descriptions, SKU/barcode, IDs, arrays, quantities, and money inputs.
- No customer PII, credentials, secrets, provider configuration, or raw internal records were added to the browser model.

## 7. Product list UX

`/dashboard/products` now provides an Arabic RTL, semantic light/dark catalog with explicit selected-store display, bounded pagination, deterministic ordering, search, status filtering, truthful status/variant/DZD-price/current-inventory summaries, loading/error/permission states, and the approved empty-state copy. It never presents fabricated products or stock.

## 8. Create and edit workflow

`/dashboard/products/new` and `/dashboard/products/:productId` support the existing Product fields: name, bounded plain-text description, slug, visibility, default SKU/barcode, DZD price/compare price, and inventory-tracking metadata. The selected Store is displayed and cannot be reassigned. Store changes clear form/detail/warehouse/mutation state and show a warning when draft state existed.

## 9. Variants

- Default-variant behavior is preserved.
- Merchant variant create/update supports name, color, size, SKU, barcode, price, compare price, and active state already present in the schema.
- Normalized duplicate combinations and scoped SKU/barcode conflicts are rejected.
- Variant writes use the existing Prisma transaction pattern at `SERIALIZABLE` isolation with bounded retry for concurrency conflicts.

## 10. Pricing

- Currency remains DZD.
- Prisma Decimal remains authoritative server-side.
- The UI restricts its integer DZD inputs to safe bounded values and never supplies an authoritative checkout price.
- Checkout/Pricing and P1-9 order commercial snapshots were not changed.

## 11. Media status

Media is **PARTIAL**. Existing, safely projected Product media is displayed. Product-screen upload was intentionally not added because the existing generic media upload boundary does not yet provide the granular Product + Store object authorization required here. No filesystem path, arbitrary URL scheme, executable upload, or storage credential is exposed.

## 12. Inventory integration

- P1-13 remains the only Inventory mutation authority.
- The Product detail reads scoped current balances only: physical, available, reserved, allocated, and damaged.
- Receipt UX calls `POST /stores/:storeId/inventory/receipts` with an explicit warehouse, variant, and positive absolute quantity.
- No Product/Variant quantity column, direct Inventory update, synthetic reservation, or zero-balance row is created by Product creation.

## 13. Warehouse scoping

Warehouse options come from `GET /stores/:storeId/inventory/warehouses`. The browser may preselect the sole returned warehouse, but it still submits its exact ID and the backend revalidates ownership. With no warehouse, the UI fails closed with `يجب إنشاء مستودع قبل إضافة المخزون.` and links to `/dashboard/inventory`; it never creates or selects one implicitly.

## 14. Publication and Storefront

Existing `DRAFT`, `PUBLIC`, and `ARCHIVED` visibility semantics are reused. Public products get an explicit Storefront link. The local verification product appeared at the canonical P1-10 route for the selected store. Archive is exposed as a non-destructive visibility update in the new UI; historical P1-9 order snapshots remain independent of later catalog edits.

## 15. Store-switch and cache safety

All Product, detail, variant, Inventory-summary, Warehouse, and mutation state is keyed by/currently guarded with `storeId`. On a live switch from Default Store to `islam`, the Default Store Product data disappeared before the new request completed, and the cross-store Product ID returned the safe not-found state. No Store A row remained visible in Store B.

## 16. RBAC and object authorization

- Product reads use `products.read`; mutations use `products.manage`.
- Stock receipt remains protected by the existing `inventory.receive` route.
- Explicit StoreAccess remains object-scope authority in addition to role permission.
- The frontend only improves affordance; API guards and service ownership checks remain final authority.

## 17. Order snapshot compatibility

P1-9 order creation and `OrderItem` commercial snapshots were not modified. Editing Product/Variant name, SKU, barcode, attributes, or price does not rewrite historical order evidence.

## 18. Tests

Targeted regression command covered StoreAccessGuard, Stores, Products/Variants, Inventory operations, Storefront, Checkout, and Orders/P1-9 integrity.

- Test suites: **12/12 passed**
- Tests: **125/125 passed**
- Product-specific portion: **3 suites, 15/15 tests passed**
- Coverage includes explicit Store create/list/detail/update boundaries, no first-store/warehouse fallback, DTO/controller routing, normalized duplicate variants, scoped inventory projections, canonical receipts, Storefront, cart/checkout, and immutable order snapshots.

## 19. Builds

- `@amos/shared` production build: PASS
- `@amos/api` production build: PASS
- `@amos/web` production build: PASS
- The web build reported three pre-existing hook dependency warnings in `OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader`; none are P1-16 files and none blocked the build.

## 20. Prisma and migrations

- Prisma schema validation: PASS
- Local target: PostgreSQL `localhost:5432 / amos_dev / public`
- Applied migrations: **17**
- Pending migrations: **0**
- Prisma/schema changes in P1-16: NONE

## 21. Local test data

One owner-authorized local Product was created through the normal API/UI:

- Product: `AMOS P1-16 Test Product`
- Product ID: `6c117efe-bc5d-40d1-8304-8740e980690c`
- Default Variant ID: `a718870a-540b-4bd6-a52b-834055f0fb4b`
- Store ID: `0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8`
- SKU: `AMOS-P1-16-TEST`
- Visibility: `PUBLIC`
- Price: `1500 DZD`
- Active Warehouse count for this Store: `0`

The Product was left in canonical inventory-tracked mode. No Inventory, InventoryMovement, Warehouse, reservation, cart order, or checkout order was created.

## 22. Manual verification

- Merchant catalog, real counts, search/filter controls, Product creation, Product edit, publication, Product detail, variant editor, media-safe empty state, Inventory summary, explicit Warehouse blocker, Storefront appearance, and Store switch fail-closed behavior: PASS.
- Storefront Product URL: `http://localhost:3001/store/0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8/products/amos-p1-16-test-product`
- Cart/Checkout integration: automated regression PASS. Manual add-to-cart was correctly disabled because the current Store has no Warehouse/available Inventory; the task explicitly prohibited inventing a Warehouse. No test order was created.
- API health: `http://localhost:4000/api/v1/health` returned HTTP 200.

## 23. Remaining risks

- **MEDIUM / existing:** Product media upload needs granular Product + Store object authorization before it is safe to expose.
- **MEDIUM / existing:** Default Store has no Warehouse and the current Inventory screen has no dedicated Warehouse-creation workflow; this blocks a real stock receipt and manual cart completion for inventory-tracked products.
- **MEDIUM / existing:** a full dashboard document reload clears the Store selection and can require explicit tenant/store reselection; live in-app switching remains fail-closed and did not leak stale data.
- **LOW:** ProductsService remains broad; a later internal split may improve maintainability without changing domain authority.
- New HIGH/CRITICAL findings: NONE.

## 24. Recommended next batch

Add an explicitly tenant/store-scoped Warehouse management workflow, then harden Product media authorization/upload as a separately reviewed object-security feature. Keep both behind existing StoreAccess/RBAC and canonical Inventory/Media services.

## 25. Final verdict

**PASS**

The two known HIGH Product risks are closed: backend Product operations no longer choose a Store implicitly, and Product creation/inventory operations no longer choose or create a Warehouse implicitly. Store/warehouse IDs are explicit and validated, Inventory authority is preserved, tests/builds/Prisma checks pass, and no new HIGH/CRITICAL regression was introduced.
