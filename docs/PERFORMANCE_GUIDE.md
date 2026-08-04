# AMOS Performance Guide: Performance First Architecture

**Status:** ACTIVE  
**Date:** 2026-08-04  

The AMOS project enforces a **Performance First Architecture**. Every implementation must optimize for speed *before* adding features. Performance is not a secondary concern; it is a foundational requirement. No feature may be considered complete unless it meets these standards.

---

## 1. Mandatory Performance Targets

Every page and feature must satisfy the following Core Web Vitals and Lighthouse metrics:

- **Lighthouse Performance Score**: `>= 95`
- **Core Web Vitals**: Must remain universally **GREEN**
- **LCP (Largest Contentful Paint)**: `< 2.0 seconds`
- **INP (Interaction to Next Paint)**: `< 200 ms`
- **CLS (Cumulative Layout Shift)**: `< 0.1`

---

## 2. Architectural Performance Rules

### Rendering & State
- **Server Components by Default**: All Next.js components must be React Server Components (RSCs) by default to minimize the JavaScript bundle sent to the client.
- **Client Components Only When Required**: Use `'use client'` strictly at the lowest possible leaf node in the component tree where interactivity (e.g., `useState`, `onClick`) is absolutely required.

### Loading & Splitting
- **Lazy Loading**: Use `next/dynamic` to lazy load heavy components (e.g., Charts, complex Modals, rich text editors) that are not immediately visible.
- **Dynamic Imports**: Implement route-level code splitting and dynamically import libraries where appropriate.
- **Suspense & Streaming**: Utilize `<Suspense>` boundaries aggressively to stream UI components as soon as data becomes available, unblocking the initial render.

### Assets Optimization
- **Images**: Always use the `next/image` component for automatic responsive resizing, WebP conversion, and lazy loading.
- **Fonts**: Use `next/font` to optimize font loading and entirely eliminate layout shifts (CLS).

### Data & Network
- **Smart Caching Strategy**: Utilize Next.js data cache appropriately. Define clear cache invalidation rules (revalidation).
- **API Request Deduplication**: Ensure multiple identical API calls are batched or deduplicated (Next.js native fetch handles this automatically; if using Axios, ensure no redundant requests are fired).
- **Pagination**: Never render huge datasets simultaneously. Use server-side pagination for any list that can exceed 50 items.
- **Virtualization**: Use virtualized lists (e.g., `react-window`) for large tables or grids where rendering DOM nodes would freeze the main thread.

### Tooling
- **Tree Shaking**: Ensure all imported libraries are tree-shakeable. Avoid importing massive libraries if only a small utility is needed (e.g., use `lodash/get` instead of the full `lodash`).
- **Bundle Size Monitoring**: Monitor the output of the Next.js build step to catch any sudden increases in bundle size.

---

## 3. Mandatory Performance Checklist

Before any branch can be merged, the developer must verify:

- [ ] **Build Passes**: `npm run build` succeeds.
- [ ] **TypeScript Passes**: `npx tsc --noEmit` returns zero errors.
- [ ] **Lighthouse Performance >= 95**: Verified via Lighthouse DevTools or CI.
- [ ] **Core Web Vitals Green**: LCP < 2s, INP < 200ms, CLS < 0.1.
- [ ] **No Unnecessary 'use client'**: Client boundaries are pushed down to leaf nodes.
- [ ] **Assets Optimized**: All images and fonts use Next.js optimization primitives.
- [ ] **Data Handled Responsibly**: Pagination or Virtualization is implemented for lists.
- [ ] **Documentation Updated**: All relevant markdown docs reflect the new state.

*Failure to check all boxes means the feature is NOT complete.*
