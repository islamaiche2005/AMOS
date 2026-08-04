# Phase 23: Frontend Architecture Report

**Status:** DRAFT  
**Date:** 2026-08-04  
**Target:** `apps/web` (Next.js 14 App Router)

---

## 1. Frontend Architecture Report

### Folder Structure & Routing
The frontend utilizes the Next.js App Router. The routing structure reveals a highly incomplete application with many placeholder routes. 
- **Completed/Partial Pages**: `app/page.tsx` (Home), `(auth)/login`, `dashboard`, `dashboard/orders`, `dashboard/products`.
- **Placeholder Pages (Empty States)**: `ai`, `analytics`, `customers`, `finance`, `inventory`, `marketing`, `plugins`, `settings`, `shipping`, `users`.
- **Missing Features**: There are absolutely zero `error.tsx` or `loading.tsx` boundary files across the entire `src/app` directory. The app fails to utilize native Next.js Error Boundaries or Suspense loading boundaries.

### Auth & Middleware
- **Middleware**: `middleware.ts` guards `/dashboard` by checking for the `amos-access-token` cookie.
- **Auth Flow**: Managed manually via React Context (`providers/auth-provider.tsx`), avoiding third-party wrappers like NextAuth.

### State Management
- **Strategy**: The application relies entirely on standard React hooks (`useState`, `useEffect`) and Context API.
- **Missing Tooling**: There are no external state management libraries (Redux, Zustand) and no asynchronous caching libraries (React Query, SWR). Data fetching is handled manually in components or via RSCs.

---

## 2. Frontend Technical Debt Report

The frontend suffers from severe technical debt due to fragmented standards and code duplication:

- **API Client Schizophrenia (HIGH RISK)**: 
  1. `lib/api-client.ts`: Uses `axios` with interceptors for CSRF and Tenant IDs. Highly mature.
  2. `lib/api.ts`: Custom `fetch` class wrapper. Legacy, lacks interceptors.
  3. `lib/api/products.ts`: Raw, un-abstracted `fetch` calls bypassing both wrappers completely.
- **Form Management**: Uses `react-hook-form` but entirely lacks `zod` schema validation (which is missing from package dependencies).
- **Component Duplication**: 
  - Three distinct sources of truth exist for basic Empty/Error/Loading states: `components/ui/EmptyState.tsx`, `components/dashboard/StateComponents.tsx`, and `components/orders/States.tsx` (which is hardcoded in Arabic).
- **Wasted Abstractions**: A generic `DataTable.tsx` component exists but goes completely ignored, with domain tables (Orders, Variants) manually rebuilding HTML tables from scratch.

---

## 3. UI Component Inventory

- **Primitives**: Scattered across `components/ui` and `components/dashboard`.
- **Tables**: Generic `DataTable.tsx` is available but unused.
- **Domain Components**: Heavily localized domain components exist (e.g., Arabic hardcoded `OrdersTable.tsx`) which violate the standardized design system.

---

## 4. API Integration Status

**Status: Highly Fragmented**

The frontend is failing to consistently consume the Phase 22 backend DTOs.
- `tenantId` is only injected when using the Axios client (`api-client.ts`). Pages using raw `fetch` or the custom `api.ts` class will silently drop context and fail backend authorization checks.
- Types are manually duplicated in many places rather than being imported strictly from `@amos/shared`.

---

## 5. Recommended Implementation Order (Phase 23)

To efficiently achieve Frontend Parity, execution must follow this strict sequence:

1. **Purge Technical Debt (Foundation)**
   - Delete `api.ts` and all raw fetch calls. Standardize 100% on `lib/api-client.ts`.
   - Install `zod` and `@hookform/resolvers`.
   - Consolidate all Empty/Error/Loading components into a single `components/ui/` source of truth.
   - Introduce global `error.tsx` and `loading.tsx` boundaries.

2. **Component Standardization**
   - Refactor the existing Orders and Products pages to use the shared `DataTable.tsx` instead of hardcoded HTML tables.

3. **Feature Rollout: Products & Catalog**
   - Implement real API fetching, creation forms, and table rendering using the standardized components.

4. **Feature Rollout: Inventory Domain**
   - Build interfaces for stock adjustments, reservations, and multi-warehouse transfers matching the Phase 22 backend DDD logic.

5. **Feature Rollout: Peripherals**
   - Build out the Shipping, Finance, Customers, and Analytics dashboards to replace current placeholders.
