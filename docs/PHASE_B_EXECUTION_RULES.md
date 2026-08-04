# PHASE B EXECUTION RULES

This document serves as the strict engineering contract for all future frontend implementations in the AMOS project. These rules enforce the Performance First architecture established in Phase A.

## 1. Strict Server Component Default
- **Default State**: Every new page, layout, and component MUST be a Server Component by default.
- **Client Boundary Limit**: The `'use client'` directive may ONLY be used at the absolute leaf nodes of the component tree (e.g., interactive buttons, forms, toggle switches).
- **No Layout Hydration**: Never place `'use client'` in a layout file or a top-level page file. 
- **Data Fetching**: All initial data fetching must occur on the server.

## 2. API & Caching Integrity
- **Single Source of Truth**: `apiClient` (Axios) remains the ONLY permissible API abstraction for communication with the backend. 
- **No Rogue Clients**: Do not install or create alternative fetch wrappers (like React Query or SWR) unless explicitly requested.
- **Server Caching**: If route-level deduping or caching is required in Server Components, wrap the `apiClient` execution within React's `cache()` or Next's `unstable_cache`.

## 3. Strict Bundle & Lazy Loading Strategy
- **Modals & Drawers**: Heavy UI overlays (like `ConfirmDialog`, `CreateProductForm`) MUST be dynamically imported using `next/dynamic` with `{ ssr: false }` to keep initial payloads minimal.
- **Bundle Verification**: The First Load JS for any given domain route must strive to remain under `150 kB`.

## 4. UI & Design System Enforcement
- **Reusable Core**: Always use the Design System foundation components (`DataTable`, `PageHeader`, `EmptyState`, `LoadingState`, `ErrorState`, `ConfirmDialog`).
- **Zero Duplication**: Do not build a local component (e.g., `ProductsTable`) if the generic `DataTable` can handle the use case via `ColumnDef`.
- **Image Optimization**: All images MUST use the `next/image` `<Image>` component. Never use raw `<img>` tags.

## 5. Type Synchronization
- **Shared First**: Always import DTOs and Interfaces from `@amos/shared` before creating local types.
- **No Duplication**: If a type exists in the backend API, it MUST be synchronized in `@amos/shared`, not duplicated locally in the frontend.

## 6. Execution Verification Protocol
For every milestone in Phase B:
1. Complete the implementation.
2. Run `npx tsc --noEmit` and ensure zero errors.
3. Run `npm run build` and ensure exit code 0.
4. Stop execution and wait for explicit approval before proceeding to the next milestone.
