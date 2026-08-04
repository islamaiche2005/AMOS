# Phase 23 Foundation Plan

**Status:** DRAFT  
**Date:** 2026-08-04  
**Target:** `apps/web`

This document defines the strict execution order for Phase 23, separating the elimination of architectural debt (Foundation) from the implementation of business logic (Domain Pages).

**CRITICAL DIRECTIVE**: The project has officially adopted a **Performance First Architecture** (see `docs/PERFORMANCE_GUIDE.md`). Every implementation must optimize for speed before adding features.

---

## Phase A: Frontend Foundation

The first objective is to eliminate all existing frontend architectural debt and establish the Performance First Architecture. **No business pages will be built until Phase A is 100% complete and verified.**

### 1. Performance Architecture Enforcement
- **Server Components by Default**: Restructure existing layouts to push `'use client'` directives exclusively to leaf nodes.
- **Initial JavaScript kept to the minimum possible**.
- **Bundle Optimization**: Ensure route-level code splitting and tree shaking are functioning correctly.

### 2. Unify API Client
- Standardize all network requests on the highly mature Axios wrapper located at `src/lib/api-client.ts`.
- Ensure API request deduplication is handled correctly.
- Ensure CSRF and `tenantId` headers are reliably injected.

### 3. Eliminate Duplicated API Layers
- Delete the custom fetch wrapper (`src/lib/api.ts`) and raw fetch calls (`src/lib/api/products.ts`).

### 4. Synchronize Shared Types
- Enforce the consumption of DTOs and interfaces from `@amos/shared`.

### 5. Build a Reusable Design System
- Establish a single source of truth for primitive UI components.
- Implement highly optimized Image (`next/image`) and Font (`next/font`) loading standards.

### 6. Replace Duplicated UI Components
- Consolidate all State components (`EmptyState`, `ErrorState`, `LoadingState`) into `src/components/ui/`.

### 7. Add `loading.tsx`
- Implement global and layout-specific Next.js `loading.tsx` files.
- Maximize the use of **Suspense + Streaming** where beneficial to stream UI and reduce LCP.

### 8. Add `error.tsx` & `not-found.tsx`
- Implement global error boundaries and 404 pages to catch runtime errors gracefully.

### 9. Optimize Data Rendering
- Implement Virtualization for large tables (e.g., `react-window`).
- Enforce Server-Side Pagination instead of rendering huge datasets.
- Implement lazy loading for heavy components and dynamic imports where appropriate.

### 10. Forms and Zod Validation
- Standardize `react-hook-form` usage with `zod` schemas matching backend DTOs.

---

## Phase B: Domain Implementation

After Phase A is verified and approved, the business domain pages will be sequentially implemented. Execution must follow this priority order:

1. **Products** (`/dashboard/products`)
2. **Inventory** (`/dashboard/inventory`)
3. **Orders** (`/dashboard/orders`)
4. **Shipping** (`/dashboard/shipping`)
5. **Finance** (`/dashboard/finance`)
6. **Analytics** (`/dashboard/analytics`)

### Definition of Done (Mandatory Checklist)
No feature implemented in Phase B may be considered complete unless:
- Build passes (`npm run build`).
- TypeScript passes (`tsc --noEmit`).
- **Lighthouse Performance >= 95**.
- **Core Web Vitals are Green** (LCP < 2.0s, INP < 200ms, CLS < 0.1).
- Documentation is updated.
