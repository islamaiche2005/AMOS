# Phase 23 Master Plan: Frontend Parity & Integration

**Status:** DRAFT  
**Date:** 2026-08-04  

## 1. Phase 23 Objectives
The primary objective of Phase 23 is to elevate the `apps/web` Next.js frontend to achieve complete parity with the stabilized backend API from Phase 22. This phase focuses on:
- Replacing all `EmptyState` dashboard placeholders with fully functional UI components.
- Unifying the fragmented API client architecture across the frontend.
- Establishing robust state management for complex UI flows (e.g., Order Creation, Inventory Transfer).
- Ensuring a cohesive, responsive, and accessible user experience across all core modules.

## 2. Current Frontend Status
- **Framework**: Next.js 14 (App Router).
- **Styling**: Tailwind CSS + generic components.
- **Completion Level**: ~30%. Core layout and routing exist, but most operational routes render placeholder components.
- **Technical Debt**: Multiple competing fetching paradigms currently exist (`api-client.ts`, `api.ts`, `api/products.ts`), leading to inconsistent error handling and typing.

## 3. Missing Dashboard Pages
The following dashboard routes currently lack functional implementations and must be built:
- `/dashboard/inventory` (Stock Overview, Warehouse Management, Transfers)
- `/dashboard/orders` (Order Management, Fulfillment workflows, Timelines)
- `/dashboard/shipping` (Carriers, Labels, Tracking)
- `/dashboard/finance` (Payments, Invoices, Refunds)
- `/dashboard/customers` (Customer profiles, Order history, Analytics)

## 4. API Integration Roadmap
To resolve the API client fragmentation, we will standardize on a single fetching paradigm:
1. **Unify API Client**: Consolidate all fetch logic into a single, strictly typed wrapper (e.g., Axios or native fetch with standardized interceptors).
2. **Type Synchronization**: Expose and consume types from `@amos/shared` to ensure frontend DTOs exactly match the backend expectations.
3. **Authentication & Context**: Standardize the injection of the JWT token and `tenantId` into all outbound requests.
4. **Module Rollout**: 
   - Week 1: Core (Auth, Tenants, Users)
   - Week 2: Catalog & Products
   - Week 3: Inventory & Orders
   - Week 4: Shipping, Finance, & Analytics

## 5. UI Component Roadmap
- **Design System Audit**: Standardize buttons, inputs, modals, and tables using a consistent Tailwind configuration.
- **Complex Components**:
  - **Data Tables**: Implement a reusable, server-side paginated/sortable table component.
  - **Forms**: Standardize on `react-hook-form` with `zod` validation matching the backend DTO constraints.
  - **Interactive Timelines**: For Order status and Shipment tracking.
  - **Metrics Widgets**: For Dashboard and Analytics overviews.

## 6. State Management Strategy
- **Server State**: Use React Server Components (RSC) for initial page loads and SEO-critical data. Use `SWR` or `React Query` for client-side data fetching, caching, and mutation synchronizations.
- **Client State**: 
  - Local component state (`useState`, `useReducer`) for UI toggles and form drafts.
  - Context API (`useContext`) for global UI state (e.g., Theme, Sidebar toggle, active Tenant context).

## 7. Testing Strategy
- **Unit Testing**: Jest + React Testing Library for isolated UI components (e.g., Buttons, Inputs, formatters).
- **Integration Testing**: Test complex forms and data tables mocking the unified API client.
- **E2E Testing**: Cypress or Playwright to verify critical user journeys (e.g., Login -> Create Product -> Place Order).

## 8. Definition of Done
- All empty placeholders are replaced with functional, data-driven interfaces.
- All legacy API fetching scripts are deleted and replaced by the unified API client.
- Forms include comprehensive client-side validation mirroring backend constraints.
- No TypeScript compilation errors exist in the `apps/web` workspace.
- The UI is responsive (Mobile, Tablet, Desktop) and accessible.

## 9. Milestones
- **Milestone 1**: API Client Unification & Design System Standardization.
- **Milestone 2**: Products, Catalog, and Customers Dashboards Complete.
- **Milestone 3**: Inventory and Orders Dashboards Complete (Complex workflows).
- **Milestone 4**: Shipping, Finance, and Analytics Dashboards Complete.
- **Milestone 5**: E2E Testing and Final Polish.

## 10. Risks
- **Backend Coupling**: Rapid frontend iteration might expose missing endpoints or DTO mismatches in the backend, requiring minor backend adjustments.
- **Performance**: Hydration mismatches or excessive client-side rendering if RSCs are not utilized effectively.
- **Scope Creep**: Expanding dashboard features beyond parity into new, unplanned functionalities.
