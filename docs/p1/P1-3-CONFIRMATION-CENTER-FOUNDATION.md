# AMOS P1-3 — Confirmation Center Foundation

Date: 2026-08-13

## Verdict

**PASS**

## 1. Baseline

- Branch: `main`
- Baseline commit: `05249ff04c26504f35bfef3c95e4167a90e3be03`
- P0: PASS — closed
- P1-1: PASS — Algeria Commerce Pack foundation
- P1-2: PASS — Algerian Checkout Foundation
- Working tree at start: clean

## 2. Existing confirmation architecture discovered

P0 already provides the canonical `OrderConfirmation` state machine, `ConfirmationAttempt` history, additive tenant/store persistence, transactional outbox events, and audit logging through `OperationalStateTransitionsService.transitionConfirmation`.

The approved transition matrix remains:

- `PENDING` → `ATTEMPTING`, `CONFIRMED`, `REJECTED`, or `EXPIRED`;
- `ATTEMPTING` → `CONFIRMED`, `REJECTED`, or `EXPIRED`;
- terminal states do not transition further.

Existing AMOS persistence also provides:

- tenant/store-scoped orders and confirmation records;
- `Order.assigneeId` linked to `TenantMembership`;
- explicit `UserStoreAccess`;
- tenant/order-scoped `OrderNote` records with membership attribution;
- tenant/store-scoped `ConfirmationAttempt` rows with server timestamps and actor IDs;
- granular permission registry, permission guard, and tenant/store guards;
- safe audit sanitization and durable confirmation transition outbox events.

P1-2 checkout stores normalized phone/address snapshots, server prices, DZD currency, and legacy-compatible delivery type needed by the workspace.

## 3. Confirmation Center architecture

P1-3 introduces an authenticated operational module around the canonical P0 domain. It provides:

- paginated confirmation queue queries;
- safe work-item/detail read models;
- store-eligible tenant membership assignment;
- provider-neutral operational attempt recording;
- safe internal order notes;
- canonical confirmation transition delegation.

The module never writes the confirmation `status` field directly. Standalone attempt recording only creates history and increments attempt metadata; it does not imply or perform a confirmation state transition.

Orders without an `OrderConfirmation` row are treated as `PENDING` in the queue. A PENDING persistence record is created when the first operational attempt or canonical transition requires one.

## 4. Files changed

- `apps/api/src/app.module.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.controller.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.controller.spec.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.module.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.spec.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.types.ts`
- `apps/api/src/modules/confirmation-center/dto/confirmation-center.dto.ts`
- `packages/shared/src/permissions/constants.ts`
- `packages/shared/src/permissions/metadata.ts`
- `docs/p1/P1-3-CONFIRMATION-CENTER-FOUNDATION.md`

## 5. Queue and read model

The normalized read model contains only confirmation-work data:

- order ID, number, creation time, commerce state, and confirmation state;
- customer display name and normalized primary/secondary phone snapshots;
- localized Wilaya reference, typed commune value, address, HOME/STOP_DESK display, and original customer note;
- item identities, snapshot names, quantities, server-authoritative prices, subtotal, shipping, total, and currency;
- assigned membership/user display, attempt count, last attempt time/outcome, and safe note summary;
- full bounded attempt and note history on detail only.

It does not serialize a full Customer, User, Order, provider payload, metadata object, payment record, credential, token, or secret.

## 6. Filters and pagination

Queue filters support:

- confirmation state, including inferred PENDING records;
- Wilaya ID;
- assignee membership ID;
- unassigned work;
- created date range;
- order reference search;
- normalized Algerian phone search using the Algeria Commerce Pack;
- structured attempt outcome.

Every query includes tenant and explicit route store scope. Pagination defaults to 20 and is capped at 100. Ordering is deterministic by ascending creation time and order ID. No full-table unbounded load or first-store fallback exists.

## 7. Assignment behavior

Assignment reuses `Order.assigneeId`. The target must be:

- an active membership in the current tenant;
- linked to an active, non-deleted user;
- explicitly granted target-store access, or hold the tenant OWNER role.
- granted both confirmation-detail and confirmation-attempt permissions when relying on store access; tenant OWNER remains the existing broader eligibility path.

Order lookup and assignment occur in one transaction. Cross-tenant memberships, inactive users, and memberships without target-store access fail before update. Successful changes use the existing sanitized audit service.

## 8. RBAC permissions

Five explicit granular permissions were added using existing conventions:

- `confirmation.queue.read`
- `confirmation.detail.read`
- `confirmation.attempt.create`
- `confirmation.transition`
- `confirmation.assign`

Routes use the existing `PermissionGuard`, alongside `AuthGuard`, `TenantGuard`, and `StoreAccessGuard`. Permission metadata is exposed through the existing registry for role configuration. Super-admin behavior remains governed by the existing guard; no new RBAC system or automatic role grant was introduced.

## 9. Attempt model and outcomes

Standalone attempt outcomes are provider-neutral and distinct from canonical confirmation state:

- `ANSWERED`
- `NO_ANSWER`
- `BUSY`
- `UNREACHABLE`
- `CALLBACK_REQUESTED`

Channels are `PHONE` or `MANUAL`. The API cannot provide actor identity or timestamps. Actor ID comes from authentication and occurrence time is generated inside the transaction. Notes are optional, plain text, trimmed, control/markup rejected, and capped at 500 characters.

## 10. Canonical transition integration

The transition API calls `OperationalStateTransitionsService.transitionConfirmation` with authenticated tenant, explicit store, authenticated actor, and validated target state. The P0 service remains responsible for:

- scoped order validation;
- transition-matrix enforcement;
- confirmation creation when absent;
- state and transition-attempt persistence;
- canonical outbox event `order.confirmation.changed.v1`;
- canonical audit behavior.

Invalid transitions propagate from the P0 service. P1-3 emits no duplicate domain event.

## 11. Notes behavior

Internal notes reuse `OrderNote`. Before persistence, the order is resolved by tenant, store, and order ID. Notes are trimmed, reject markup/control content, and are capped at 1,000 characters. Membership identity is server-supplied. Note text is not copied into audit metadata or logs.

## 12. Tenant/store isolation

- Every list/detail/mutation order lookup includes tenant and explicit store.
- Route `storeId` is protected by `StoreAccessGuard`.
- Assignment validates tenant membership and exact store access.
- Attempt and note tenant/store/actor values come only from trusted context.
- Phone search is normalized before a scoped relational query.
- Missing, cross-tenant, and cross-store order IDs return the same not-found behavior.
- No arbitrary tenant, actor, timestamp, or first-store fallback exists.

## 13. API routes

Authenticated routes are store-explicit:

- `GET /confirmation-center/stores/:storeId`
- `GET /confirmation-center/stores/:storeId/:orderId`
- `POST /confirmation-center/stores/:storeId/:orderId/attempts`
- `POST /confirmation-center/stores/:storeId/:orderId/transition`
- `POST /confirmation-center/stores/:storeId/:orderId/assign`
- `POST /confirmation-center/stores/:storeId/:orderId/notes`

No anonymous/public confirmation endpoint was introduced.

## 14. Security and privacy review

- Cross-tenant/order/store IDOR: fail closed through scoped queries and route store guard.
- Arbitrary assignee: rejected by active tenant membership and store-access query.
- Unauthorized operations: distinct granular route permissions.
- Direct confirmation status writes: absent from Confirmation Center.
- Client actor/timestamp injection: fields are absent from DTOs and rejected by whitelist validation.
- Client state authority: transition DTO accepts only a validated canonical target; P0 matrix decides legality.
- PII: minimal current-order customer data only; no customer history/full record serialization.
- Logging: no customer data, notes, headers, Authorization, or Cookie values are logged.
- Secrets/provider payloads: not selected or returned.
- Listing: bounded to 100 with deterministic ordering.

No new HIGH or CRITICAL security issue was found.

## 15. Prisma, migration, and database status

- Prisma schema changed: **NO**
- Migration created or applied: **NO**
- Database rows modified during implementation/verification: **NO**
- Backfill required: **NO**
- Dependencies changed: **NO**

## 16. Tests

Targeted P1-3 and regression result:

- **8/8 suites passed**
- **88/88 tests passed**

Coverage includes queue tenant/store scope, pagination, state/assignment/unassigned/outcome/phone filters, detail privacy and IDOR rejection, eligible/ineligible assignment, structured attempts, invalid outcomes, bounded notes, server actor/time, canonical transition delegation/rejection, permission metadata and rejection, canonical P0 confirmation states, orders, P1-2 checkout, audit, and outbox service/processor.

No separate auth/users suite exists in the inspected modules; permission enforcement is covered directly with `PermissionGuard` in the Confirmation Center controller suite.

## 17. Production build

- Shared workspace build required after adding registry constants: **PASS**
- `npm.cmd run build --workspace=@amos/api`: **PASS**

Generated shared build output remains ignored and is not part of the source change set.

## 18. Deferred work

- confirmation workforce UI;
- role templates/default permission grants for new installations;
- bulk and automatic assignment strategies;
- callback scheduling/date persistence;
- advanced queue analytics and service-level metrics;
- WhatsApp/SMS/email delivery;
- call-provider integration and recordings;
- AI confirmation agent;
- payroll and workforce performance;
- per-note classification separating customer checkout notes from later internal notes;
- customer phone legacy-data normalization.

## 19. Remaining HIGH/CRITICAL issues

No remaining HIGH or CRITICAL issue blocks this foundation.

Existing tenants must explicitly grant the new permissions to non-owner roles before agents can use these routes. This is intended fail-closed behavior, not an authorization bypass.

## 20. Final verdict

**PASS**

The P0 state machine remains canonical, the queue and mutations are tenant/store isolated, assignment cannot cross membership/store boundaries, attempts remain distinct from state, all routes are explicitly permission protected, no Prisma change was required, targeted regressions pass, and the production API build passes.
