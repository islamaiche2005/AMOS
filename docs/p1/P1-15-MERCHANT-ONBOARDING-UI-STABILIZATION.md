# P1-15 — Merchant Onboarding, Store Selector & UI Theme Stabilization

## 1. Baseline

- Branch: `main`
- Baseline commit: `5c187bfe68bea7688602e14db268c91bb3cabf55`
- Local API: `http://localhost:4000/api/v1`
- Local web: `http://localhost:3001`
- Local database: PostgreSQL `localhost:5432 / amos_dev / public`
- Redis: `localhost:6379`

## 2. Observed store-selector bug

The authenticated owner had one explicit `UserStoreAccess` row for `Default Store`, but the selector still displayed `اختر متجرًا` with no usable selection after access was granted.

The selector is populated by `GET /api/v1/stores?limit=100&offset=0`. An authenticated read during discovery returned the expected `Default Store` (`0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8`). The defect was therefore in client lifecycle/state, not missing database access.

## 3. Root cause

- `StoreProvider` loaded stores on initial mount/tenant change/manual retry only.
- The local browser session pre-dated the store-access grant, so its empty result remained stale.
- No focus or visibility revalidation existed after an external access change.
- With one accessible store and no remembered selection, the old provider intentionally left the selector unselected.
- The native operating-system `<select>` rendered light option surfaces inside the dark shell, producing the observed contrast mismatch.

No login/session token rehydration is required after a store-access change. A fresh scoped list read is sufficient.

## 4. Store selector fix

- The provider revalidates on tenant changes, manual retry, window focus, and return to a visible tab.
- Stale concurrent reads are ignored with a request generation identifier.
- Only active, non-deleted stores explicitly assigned to the authenticated membership are returned.
- Stores are ordered deterministically by Arabic-aware name and stable ID.
- A remembered store is restored only if it remains in the accessible result; otherwise local storage and the store cookie are cleared.
- If exactly one accessible store exists, the client explicitly selects it as a UX convenience. This is not backend authority: every scoped request still carries an explicit store ID and `StoreAccessGuard` remains authoritative.
- A custom semantic store popover replaces the native select, keeping foreground/background contrast paired in both themes.
- Store changes dispatch a scoped-change event and key-remount the dashboard content, clearing rows, drawers, requests, and mutation state across store-scoped pages.

There is no first-store fallback in the selector, Stores API, or `StoreAccessGuard`.

## 5. Accessible-store behavior and security

- `StoresService.findAll` requires `tenantId`, `membershipId`, `isActive = true`, `deletedAt = null`, and an exact `UserStoreAccess` relation.
- The historical Owner list/access bypass was removed. Owner capabilities remain permission-driven, while data scope requires explicit store access.
- `StoreAccessGuard` still verifies the requested store belongs to the current tenant before checking the exact membership/store access row.
- `limit` is bounded to 1–100 and `offset` cannot be negative.
- The browser never supplies an authoritative `tenantId`.

## 6. Create-store behavior

The existing canonical `POST /api/v1/stores` route is reused with `stores.manage` authorization.

- The active tenant and membership come from authenticated context.
- The accepted merchant input is limited to name and a validated lowercase slug.
- Server defaults are `DZD`, `ar-DZ`, and `DZ`; arbitrary create-time settings are not accepted.
- Store creation and explicit creator `UserStoreAccess` creation run in the same Prisma transaction.
- The existing tenant-scoped unique slug constraint remains authoritative.
- No domain, fake product, or fake order is created.
- After success, the new store is inserted into the accessible list, selected explicitly, and the list is revalidated.

For zero accessible stores the UI now says `لا يوجد لديك متجر بعد` and exposes `إنشاء متجر`; it never silently creates one.

## 7. Merchant onboarding

The dashboard includes a compact, real-data onboarding rail for the explicitly selected store:

1. selected store;
2. product readiness;
3. storefront theme;
4. public storefront preview;
5. first real order, based on the canonical dashboard order count.

No fake completion or sample commerce data is generated.

## 8. Product-management readiness

Product UI routes exist at `/dashboard/products` and `/dashboard/products/new`. However, the current create service still calls `ProductsService.getDefaultStoreId(tenantId)` and therefore chooses the first tenant store instead of consuming an explicit authorized store scope.

This is pre-existing multi-store security/correctness debt. The onboarding create-product shortcut is intentionally explanatory/disabled rather than sending a merchant into an unsafe scope. The immediate recommended batch is:

**P1-16 — Product Management UX & Explicit Store Scoping**

That batch should remove the product first-store fallback, add explicit `storeId` route/guard semantics, and connect the existing product UI to the selected store.

## 9. Storefront and theme entry

- `عرض المتجر` derives `/store/:selectedStoreId` from the current explicit selection and opens it separately.
- `تخصيص المتجر` uses `/dashboard/storefront-theme`.
- `StorefrontThemeEditor` already resets persisted theme, registry, messages, warnings, and errors on every `selectedStoreId` change. Its common form surfaces now use the semantic theme primitives.

## 10. Light/dark theme architecture

An `AppearanceProvider` owns a local `light | dark` preference at `amos:appearance`. A small pre-hydration bootstrap applies the saved or OS preference before React renders, preventing a theme flash. The header exposes an accessible light/dark toggle.

The shared CSS now defines semantic RGB tokens for:

- background;
- surface and elevated surface;
- foreground and muted foreground;
- border and strong border;
- input;
- popover.

The frontend-design skill influenced this implementation by keeping the visual correction in shared semantic primitives rather than scattering one-off white/black fixes across screens.

## 11. Contrast stabilization

The dashboard shell, sidebar, top bar, cards, panels, fields, buttons, tables, popovers, dialogs, store selector, empty/loading states, operational drawers, status pills, authentication page, and theme editor now derive common foreground/background pairs from the semantic tokens. Dark mode preserves the existing AMOS visual identity; light mode no longer inherits a forced dark `color-scheme`.

## 12. Login behavior

- Password remains `type=password` by default.
- The keyboard-accessible control switches only the input type and announces `إظهار كلمة المرور` / `إخفاء كلمة المرور`.
- Password value is neither persisted nor logged and never enters the URL.
- Invalid credentials produce the non-enumerating message `تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.`
- Network/CORS absence produces a separate safe service-connectivity message; raw backend errors are never rendered.
- Development CORS explicitly allows only the AMOS origins `http://localhost:3000` and `http://localhost:3001` in addition to configured development origins. Production does not gain local origins or wildcards.

## 13. Navigation and store-switch safety

Existing navigation exposes Dashboard, Orders, Confirmation, Fulfillment, Inventory, Returns, Shipping, Products, Customers, and Storefront Theme. The store menu adds direct theme, public storefront, and create-store actions.

The dashboard subtree is remounted with the selected store ID as its key. This is a broad safety boundary in addition to each operational screen's existing request cancellation/state reset, preventing prior-store rows/details/mutation results from remaining visible.

## 14. Files changed

P1-15 implementation:

- `apps/api/src/common/guards/store-access.guard.ts`
- `apps/api/src/common/guards/store-access.guard.spec.ts`
- `apps/api/src/modules/stores/dto/create-store.dto.ts`
- `apps/api/src/modules/stores/stores.controller.ts`
- `apps/api/src/modules/stores/stores.service.ts`
- `apps/api/src/modules/stores/stores.service.spec.ts`
- `apps/web/src/app/(auth)/login/page.tsx`
- `apps/web/src/app/dashboard/storefront-theme/page.tsx`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/components/layout/DashboardLayout.tsx`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/layout/StoreContext.tsx`
- `apps/web/src/components/layout/StoreCreationDialog.tsx`
- `apps/web/src/components/layout/StoreSwitcher.tsx`
- `apps/web/src/components/layout/TopNav.tsx`
- `apps/web/src/components/operations/MerchantOnboarding.tsx`
- `apps/web/src/components/operations/OperationsHome.tsx`
- `apps/web/src/components/operations/OperationsPrimitives.tsx`
- `apps/web/src/components/settings/storefront-theme/StorefrontThemeEditor.tsx`
- `apps/web/src/providers/appearance-provider.tsx`
- `apps/web/src/styles/globals.css`
- `docs/p1/P1-15-MERCHANT-ONBOARDING-UI-STABILIZATION.md`

Local login/CORS prerequisite completed in the same uncommitted working tree:

- `apps/api/src/config/cors-origins.ts`
- `apps/api/src/config/cors-origins.spec.ts`
- `apps/api/src/config/namespaces/app.config.ts`
- `apps/api/src/main.ts`

## 15. Tests and builds

- Focused API regressions: **13 suites / 113 tests PASS**
  - Stores and explicit store access
  - Dashboard
  - Storefront theme
  - Orders
  - Customers
  - Inventory
  - Returns
- Development CORS: **1 suite / 5 tests PASS**
- Unique total: **14 suites / 118 tests PASS**
- Shared production build: **PASS**
- API production build: **PASS**
- Web production build: **PASS**, 27 static pages generated
- Web build retained three pre-existing React hook dependency warnings in untouched files: `OrderDetailsPanel.tsx`, `WilayaPricesTable.tsx`, and `MediaUploader.tsx`.
- `git diff --check`: **PASS** (line-ending notices only)

The web workspace has no frontend component test runner. Login toggle, remembered-store clearing, and remount behavior are type/build validated; backend authority and store scoping are covered by Jest.

## 16. Prisma, migrations, and database

- Prisma schema: **unchanged and valid**
- Migration status: **17 applied / 0 pending; database up to date**
- New migrations: **none**
- P1-15 database writes: **none**
- The previously approved single local `UserStoreAccess` row for the owner/Default Store was reused and not altered.

## 17. Manual review URLs

- Login: `http://localhost:3001/login`
- Dashboard / store selector / onboarding: `http://localhost:3001/dashboard`
- Store creation: open the store menu in the dashboard header, then select `إنشاء متجر`
- Products list: `http://localhost:3001/dashboard/products`
- Products create route (not linked from onboarding pending P1-16): `http://localhost:3001/dashboard/products/new`
- Storefront Theme: `http://localhost:3001/dashboard/storefront-theme`
- Default Store public storefront: `http://localhost:3001/store/0145239b-ca7f-4a5d-a2dd-dbcb57a4d2c8`

API health and web login both return HTTP 200. API, web, PostgreSQL, and Redis are left running.

## 18. Deferred work and risk

- **Existing HIGH:** Product create still uses a tenant first-store fallback and is not safe for multi-store onboarding. It is not exposed by the new onboarding CTA and must be remediated in P1-16.
- Final brand-level polish and per-page visual cleanup remain a later dedicated design review.
- A frontend component test harness remains deferred; this batch did not introduce a new framework.
- No new HIGH or CRITICAL finding was introduced.

## 19. Final verdict

**PASS**

The observed selector bug is fixed at its lifecycle root, explicit membership/store authorization is enforced, zero-store creation and real-data onboarding are available, the common light/dark shell is coherent, login safety is improved, and the existing unsafe product entry is visibly gated for P1-16 rather than concealed.
