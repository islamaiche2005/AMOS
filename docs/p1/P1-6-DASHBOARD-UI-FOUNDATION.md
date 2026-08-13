# P1-6 — Dashboard UI Foundation

## 1. Baseline

- Branch: `main`
- Baseline commit: `85c9b27a462f7d7742a92d1eb65e98353a0eb560`
- Scope: reusable dashboard shell and safe operational read integrations only

## 2. Existing frontend architecture discovered

AMOS already used Next.js 14 App Router, React 18, Tailwind, Lucide, Axios, server-derived authentication, HttpOnly auth cookies, an `X-Tenant-Id` request convention, CSRF headers for mutations, and reusable table/loading/empty/error primitives. The dashboard layout, left-fixed English sidebar, light-first header, and placeholder account/notification content were the principal shell gaps.

There was no maintained frontend test runner or test dependency in `@amos/web`; its production build is the maintained type/lint integration gate. Existing Confirmation Center and Fulfillment Center APIs already supplied bounded, tenant/store-scoped queue and detail contracts. Shipping only supplied a single-order lookup, not a bounded shipment queue.

## 3. Dashboard shell architecture

- `SidebarProvider` owns independent mobile-open and desktop-collapse states.
- Desktop collapse preference is persisted in local storage under `amos:dashboard-sidebar-collapsed`.
- `StoreProvider` loads only stores returned by the authenticated `/stores` endpoint, validates persisted selection against that list, and never selects a first store automatically.
- Store selection is namespaced by tenant in local storage and mirrored to a non-secret `amos-store-id` cookie for future server reads.
- Tenant switching and logout clear the active store cookie.
- API errors are mapped to safe UI messages; raw backend messages are not rendered.

## 4. Routes created or hardened

- `/dashboard` — operational home
- `/dashboard/orders` — real store-scoped order ledger
- `/dashboard/confirmation` — P1-3 queue and detail view
- `/dashboard/fulfillment` — P1-5 queue and quantity detail view
- `/dashboard/shipping` — explicit unavailable state for the missing list contract

Existing foundation routes remain linked for products, customers, finance, marketing, analytics, team, apps, AI, and settings.

## 5. Navigation

The shared navigation is Arabic, compact, and grouped into one reusable route registry. It contains Dashboard, Orders, Confirmation, Inventory/Fulfillment, Shipping, Products, Customers, Finance, Marketing, Analytics, Team, Apps, AI, and Settings. The backend remains the final permission authority. AMOS does not currently expose the authenticated membership's effective permission set to the web client, so links are not hidden using invented role logic; protected APIs render a dedicated 403 state instead.

## 6. Dark and RTL behavior

- Dark mode is the default root mode.
- The sidebar uses CSS logical positioning (`inset-inline-end`, `margin-inline-end`) so it appears on the right in Arabic and remains LTR-ready.
- Expanded width is 272px; collapsed width is 80px.
- Mobile navigation opens from the logical edge over a dismissible overlay.
- Cairo remains the Arabic interface typeface; Inter/tabular numerals are used for order references, counts, money, and quantities.
- The visual language uses a pitch canvas, charcoal panels, restrained graphite borders, cobalt focus/action, amber attention, and emerald success without gradients or fabricated alert badges.

## 7. Dashboard home

The home reads `/dashboard/overview` and renders only real endpoint values. Its operations handoff rail shows Orders, Confirmation projection, Fulfillment projection, and pending shipments with explicit source notes. KPI cards distinguish legacy `Order.status` compatibility projections from canonical state-machine counters. `FulfillmentStatus.READY` is shown as unavailable because the current dashboard endpoint does not expose it; no zero is fabricated. Inventory warnings and latest orders are real bounded data.

The dashboard endpoint is tenant-wide. When a store is selected, the UI clearly states that the dashboard figures remain tenant-wide rather than pretending to filter them.

## 8. Orders UI

The order ledger uses a new minimal read route, `GET /orders/stores/:storeId`, which delegates to the existing Orders service. Because `storeId` is a route parameter, the existing global `StoreAccessGuard` can enforce membership access. The result is bounded and server-filtered by status. The list shows order reference, customer, phone, Wilaya, total/currency, legacy order state, canonical confirmation state, canonical fulfillment state, and creation date.

The service projection was additively extended with Wilaya display data and status-only Confirmation/Fulfillment relations. No order state or business behavior changed.

## 9. Confirmation UI

The page reads the P1-3 store-scoped queue and detail endpoints. It supports bounded pagination, server-side order/phone search, confirmation-state filtering, loading, empty, retry, safe error, and 403 states. The queue shows customer, phone, Wilaya, total, confirmation state, assignee, attempt count, and latest attempt. A read-only drawer shows delivery context, commercial lines, and attempt history. Mutations were intentionally deferred so the UI cannot bypass RBAC or canonical transitions.

## 10. Fulfillment UI

The page reads the P1-5 store-scoped queue and detail endpoints. It supports bounded pagination, server-side order search, fulfillment-state and shortage filters, and the same reusable UI states. The queue shows warehouse, fulfillment state, line count, aggregate reserved/picked/packed quantities, shortage, readiness, and latest activity. The detail drawer shows ordered, reserved, picked, packed, and shortage quantities per item. No stock-edit or direct-status control exists.

## 11. Shipping UI

No suitable bounded shipment-list API exists. The page therefore renders an explicit unavailable state and names the exact deferred contract:

`GET /stores/:storeId/shipments?page=&limit=&status=`

The page does not substitute tenant-wide provider configuration for shipment data, call a courier, expose provider payloads, or fabricate shipment rows.

## 12. API integration and safety

- Existing cookie, CSRF, Axios envelope-unwrapping, and 401 refresh behavior is reused.
- No tenant identifier is accepted from page controls.
- Store IDs come only from the authenticated accessible-store response.
- Orders, Confirmation, and Fulfillment reads use explicit route store scope.
- No credentials, provider configuration, raw internal errors, or secrets are rendered or logged.
- No mutation endpoint is called by the new operational pages.

## 13. RBAC behavior

Backend guards remain authoritative. Store selection is limited to `/stores` results, store-scoped APIs enforce their existing guards, and 403 responses receive a dedicated permission-denied state. Action controls were deferred because the frontend has no effective-permissions endpoint and must not infer privileges from a role label.

## 14. Responsive behavior

The desktop shell provides the primary dense operations experience. Tables scroll horizontally on smaller viewports, header controls contract without hiding store scope, drawers become full-width on mobile, and filters stack. The sidebar becomes an off-canvas right-side panel on mobile/tablet.

## 15. Files changed

### API

- `apps/api/src/modules/orders/orders.controller.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/orders/orders.service.spec.ts`

### Web shell and shared infrastructure

- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/dashboard/layout.tsx`
- `apps/web/src/components/layout/DashboardLayout.tsx`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/layout/SidebarContext.tsx`
- `apps/web/src/components/layout/StoreContext.tsx`
- `apps/web/src/components/layout/TopNav.tsx`
- `apps/web/src/lib/design-system.ts`
- `apps/web/src/lib/safe-api-error.ts`
- `apps/web/src/providers/auth-provider.tsx`
- `apps/web/src/styles/globals.css`

### Web operational routes and components

- `apps/web/src/app/dashboard/page.tsx`
- `apps/web/src/app/dashboard/orders/page.tsx`
- `apps/web/src/app/dashboard/confirmation/page.tsx`
- `apps/web/src/app/dashboard/fulfillment/page.tsx`
- `apps/web/src/app/dashboard/shipping/page.tsx`
- `apps/web/src/components/operations/OperationsHome.tsx`
- `apps/web/src/components/operations/OperationsPrimitives.tsx`
- `apps/web/src/components/operations/OrdersOperations.tsx`
- `apps/web/src/components/operations/ConfirmationOperations.tsx`
- `apps/web/src/components/operations/FulfillmentOperations.tsx`
- `apps/web/src/components/operations/ShippingOperations.tsx`
- `apps/web/src/lib/api/operations.ts`
- `apps/web/src/lib/api/orders.ts`
- `apps/web/src/types/operations.ts`
- `apps/web/src/types/orders.ts`

### Documentation

- `docs/p1/P1-6-DASHBOARD-UI-FOUNDATION.md`

## 16. Tests and exact counts

- Maintained web unit/component test runner: not present; no dependencies were installed and no parallel test framework was introduced.
- Targeted API Orders service: **10/10 tests passed** (including explicit store scope and operational-state projection coverage).
- Web production build performed the maintained Next.js compile, lint integration, type check, and generation of **25/25 routes**.

## 17. Web production build

`npm.cmd run build --workspace=@amos/web`: **PASS**.

Three pre-existing React Hook dependency warnings remain in untouched files:

- `components/orders/OrderDetailsPanel.tsx`
- `components/shipping/WilayaPricesTable.tsx`
- `components/ui/MediaUploader.tsx`

No P1-6 warning was introduced.

## 18. API build

`npm.cmd run build --workspace=@amos/api`: **PASS**.

## 19. Prisma and database status

- `schema.prisma`: unchanged
- Migrations: none created or modified
- Database data: untouched
- Database commands: none run

## 20. Deferred UI and backend gaps

- Bounded, store-scoped shipment queue endpoint and real Shipping table.
- Store-scoped Dashboard Overview or dedicated canonical Confirmation/Fulfillment KPI endpoint.
- Authenticated effective-permission read contract for proactive navigation/action filtering.
- Permission-aware Confirmation/Fulfillment mutations and confirmation dialogs.
- A maintained frontend component-test harness.
- Advanced table density preferences, command palette, saved filters, and live updates.

## 21. Remaining HIGH/CRITICAL issues

No new HIGH or CRITICAL issue was found or introduced in P1-6. A pre-existing store-membership limitation remains on the legacy tenant-scoped `GET /orders/:id` detail route; the new operational ledger deliberately does not link to that route. A store-parameterized detail contract should be reviewed before enabling its action surface.

## 22. Final verdict

**PASS**

The reusable dark RTL dashboard shell, explicit store context, real Orders/Confirmation/Fulfillment reads, safe unavailable Shipping state, responsive UI states, builds, and targeted regression gate all satisfy P1-6 without Prisma, migration, database, courier, or state-machine changes.
