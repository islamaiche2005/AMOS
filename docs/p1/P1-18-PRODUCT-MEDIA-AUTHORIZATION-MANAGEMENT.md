# AMOS P1-18 — Product Media Authorization & Management

## 1. Baseline

- Repository baseline: `ffd404e` on `main`.
- P1-16 explicit Store scoping, P1-17 Warehouse scoping, P1-10 Storefront, and P1-9 immutable order snapshots remain authoritative.
- The EcomFlow reference package was read only. The 17 untracked EverShop research files were not changed.

## 2. Current AMOS media architecture

AMOS uses the existing `Media`, `MediaVariant`, and `ProductMedia` records, NestJS module/service boundaries, Prisma/PostgreSQL, and the configured storage provider. Product media is now managed through explicit Store and Product routes. Protected media metadata is read through Store-scoped routes; image bytes use provider-generated public URLs.

## 3. EcomFlow media treasures used

The implementation adopts the useful concepts of a deterministic featured image, explicit gallery ordering, generated image derivatives, WebP delivery, safe association removal, and merchant-friendly image management. It does not copy WordPress attachment IDs, `post_meta`, `wp_uploads`, PHP handlers, bundled demo files, or filename-based authorization.

## 4. Existing security gap

The former generic tenant-wide media mutation surface was too broad for Product media. A caller could address media without proving the selected Store, Product ownership, and Media association as one authorization chain.

## 5. Authorization model

Every Product media mutation now follows:

`authenticated user -> tenant membership -> explicit Store -> StoreAccess -> Product in Store -> Media association/ownership`

The service repeats object-ownership checks inside the transaction. Cross-tenant and cross-Store Product/Media combinations are rejected. Generic `/media` mutations are removed; Store-scoped metadata reads return safe fields only.

## 6. RBAC

- Store-scoped media metadata reads require `PRODUCTS_READ`.
- Upload, attach, featured selection, reorder, and detach require `PRODUCTS_UPDATE`.
- `StoreAccessGuard` is required in addition to RBAC. Owner/admin roles do not bypass object authorization.

No permission model, seed, or Prisma change was introduced.

## 7. ProductMedia relationship

The existing `ProductMedia` join is the canonical Product/gallery association. The first uploaded image becomes primary atomically. Duplicate associations are rejected, galleries are capped at 20 items, and returned order is deterministic.

## 8. Variant media status

Variant-specific Product image assignment remains deferred. The existing `MediaVariant` concept represents generated file derivatives, not a Product Variant-to-Media association. P1-18 does not reinterpret it or add a schema relationship without approval.

## 9. Upload and storage status

`POST /stores/:storeId/products/:productId/media/upload` creates one canonical Media record and immediately associates it with the verified Product. Storage paths use server-generated tenant/media UUID segments and fixed derivative names; the client filename never controls a path. Storage errors are normalized and partial writes are compensated when safe.

For `STORAGE_DRIVER=LOCAL`, the API serves the configured fixed directory at `/uploads`. Delivery disables directory indexes and dotfile access, returns `X-Content-Type-Options: nosniff`, and uses one-year immutable caching for UUID-addressed derivatives.

## 10. Allowed types and limits

- Declared and decoded formats: JPEG, PNG, WebP.
- Maximum upload size: 10 MiB.
- Maximum decoded pixels: 40 million.
- Maximum width or height: 12,000 pixels.
- Animated images and arbitrary/executable content are rejected.
- Processed derivatives are emitted as WebP.

## 11. Primary image logic

Primary selection is scoped to one verified Product and performed atomically. Exactly one attached image is primary when a primary exists. The first upload becomes primary; setting another primary clears the former selection in the same transaction.

## 12. Ordering logic

Reorder accepts the complete, non-empty set of currently attached Media IDs, rejects foreign/missing/duplicate membership, caps the list at 20, and normalizes positions sequentially from zero.

## 13. Delete and detach semantics

The public Product route exposes detach, not destructive Media deletion. Detach removes only the verified `ProductMedia` association, clears the Product primary link when necessary, and normalizes remaining positions. Physical deletion and general media-library lifecycle management remain deferred. Internal upload compensation deletes only media with no Product references.

## 14. Storefront integration

Storefront Product detail returns the primary image first and a bounded gallery belonging to that Product and Store. Product lists project the primary thumbnail only. Products without images still render safely. Historical order snapshots are unchanged.

## 15. Store switch and cache safety

The Product media manager is keyed to the selected Store. Changing Store clears pending files, previews, mutation state, and Product-scoped media state so stale data cannot be reused across Store boundaries.

## 16. Product list/detail UX

The dashboard Product form includes an Arabic RTL media manager with preview, alt text, upload state, primary selection, ordering, and confirmed detach. Actions have disabled/loading states and keyboard-visible focus. Legacy `ProductImage` entries are shown as read-only fallback data rather than silently treated as manageable canonical media.

## 17. Tests

Focused result: **89 passed, 0 failed across 9 suites**.

- Product controller/service: 20.
- Media controller/service: 12.
- Image processor/storage: 15.
- Storefront: 16.
- Store access guard: 2.
- Checkout regression: 24.

These cover Store/Product/Media object authorization, cross-Store and cross-tenant rejection, upload validation, generated paths, primary/order/detach behavior, safe missing-image behavior, and storefront projection. No destructive database E2E harness was run.

## 18. Builds

- `@amos/shared`: PASS.
- `@amos/api`: PASS.
- `@amos/web`: PASS.

The web build reports three pre-existing hook-dependency warnings in Order details, Wilaya prices, and the legacy UI MediaUploader; none is in the P1-18 Product media manager.

## 19. Prisma and migrations

- Prisma schema validation: PASS.
- Migration status: 17 migrations found; database schema is up to date.
- Prisma schema changes: none.
- Migration changes: none.

## 20. Database and local test media

The authorized application-API smoke test used:

- Store: `0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8`.
- Product: `6c117efe-bc5d-40d1-8304-8740e980690c`.
- Variant (unchanged): `a718870a-540b-4bd6-a52b-834055f0fb4b`.
- Media: `3a393b41-9077-426c-b9d3-ea3ad7a94cc9`.
- ProductMedia created: `0e76e788-3e1a-4da1-9db0-d3ea742daa8d`.
- Provider: `LOCAL`.
- URL: `http://localhost:4000/uploads/2621f60c-cfa7-424a-8aaa-7ec7cd6d817c/3a393b41-9077-426c-b9d3-ea3ad7a94cc9/medium.webp`.
- Initial/final attached order before detach: primary `true`, position `0`.

The ProductMedia association was detached through the application API after storefront verification. The Media row and immutable local asset remain; no direct SQL, seed, reset, migration, order, or extra media record was used.

## 21. Unresolved limitations

- Variant-specific image association is deferred.
- Physical deletion, orphan collection, retention policy, and full media-library lifecycle are deferred.
- Existing legacy `ProductImage` data remains a read-only compatibility fallback.
- Local static delivery is suitable for local operation; production object storage/CDN policy remains deployment-specific.

## 22. Remaining HIGH/CRITICAL risks

None identified in the P1-18 scope. The deferred lifecycle items above are limitations, not unresolved HIGH/CRITICAL authorization paths.

## 23. Recommended next batch

Define an owner-approved variant-to-media relationship and a reference-aware media retention/orphan cleanup policy, including production object-storage delivery controls. Any required Prisma change must pass a separate Prisma gate.

## 24. Result

**P1-18 PASS** — subject to final `git diff --check` and owner review. No staging, commit, or push was performed.
