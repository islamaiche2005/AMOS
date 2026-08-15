# P1-7 Operations Data & Actions Completion

## 1. Baseline

- Branch: `main`
- Baseline commit: `814c4e8dea0c935caa93c2710e692fd8d79c0db2`
- P0 status at start: closed
- P1-1 through P1-6 status at start: PASS
- Database changes in P1-7: none

## 2. P1-6 gaps discovered

The P1-6 operations shell already provided an explicit store selector and live, bounded reads for orders, confirmation, and fulfillment. The following operational gaps remained:

- Shipping displayed an explicit unavailable state because there was no safe bounded store route.
- Orders displayed a bounded list but had no store-scoped operational detail contract.
- Confirmation exposed live queue/detail data but no UI wiring for assignment, attempts, or canonical transitions.
- Fulfillment exposed live queue/detail data but no UI wiring for initialization, absolute pick/pack quantities, shortages, or canonical transitions.
- The dashboard still consumed a tenant-wide legacy overview rather than exact store-scoped canonical operational counters.
- Permission identifiers are not exposed to the current web auth context, so the frontend cannot proactively enumerate every allowed action. Backend guards remain the authority and the UI handles `403` safely.

No existing strong mutation service was duplicated. P1-7 reuses the P1-3 Confirmation Center and P1-5 Fulfillment Center APIs and state-machine services.

## 3. Shipping endpoint

Added:

`GET /stores/:storeId/shipments`

The route is protected by authentication, tenant resolution, `SHIPMENTS_READ`, and store access checks. The route requires an explicit UUID store ID and never accepts a browser-supplied tenant ID.

The service query always combines:

- the current tenant;
- the explicit store through the related order;
- non-deleted orders;
- bounded pagination (`1..100`);
- deterministic ordering by `createdAt DESC, id DESC`.

Supported safe filters are canonical shipment state, exact provider code, order reference, tracking reference, and ISO date range. The response is a dedicated operations projection containing shipment/order identifiers, canonical state, fulfillment readiness, provider identity, first tracking reference, warehouse, and timestamps. It does not select or serialize provider raw status, provider payloads, credentials, label URLs, webhook secrets, or customer PII.

## 4. Shipping UI

The Shipping operations page now consumes the store-scoped endpoint and supports:

- loading, bounded pagination, empty state, safe error/retry, and `403` handling;
- canonical state, provider-code, order-reference, and tracking filters;
- shipment/order reference, fulfillment state/readiness, provider, tracking, warehouse, and update time;
- immediate render-time invalidation when the selected store changes.

No courier network calls or shipment mutations were added.

## 5. Orders detail

Added:

`GET /orders/stores/:storeId/:id`

The lookup is one tenant/store/order-scoped query and returns `404` for cross-tenant or cross-store identifiers. It returns a purpose-built operations projection rather than a raw Prisma record:

- customer name, normalized snapshot phone, optional secondary phone;
- Wilaya, commune snapshot identifier, address, and canonical `HOME` / `STOP_DESK` presentation (`OFFICE` is translated only at this compatibility boundary);
- order reference/timestamps/currency/subtotal/shipping/total;
- item snapshot product, variant, SKU, quantity, authoritative unit price, and line total;
- commerce, confirmation, fulfillment, warehouse, and latest shipment summary.

Cost price, raw phone input, provider raw status, labels, secrets, credentials, and unrelated customer history are not selected. The existing orders list was also changed from broad Prisma includes to an explicit safe select and deterministic ordering.

## 6. Confirmation actions

The UI now calls only the existing canonical P1-3 mutation routes for:

- eligible assignee selection and assignment;
- bounded confirmation attempt recording using the approved outcome/channel vocabulary;
- legal confirmation-state transitions.

An authenticated, store-scoped, `CONFIRMATION_ASSIGN` assignee-list route was added. It returns at most 100 active eligible tenant memberships in stable order. Assignment reuses the same eligibility predicate transactionally.

Assignment and state transitions require a confirmation dialog. All actions have submitting/disabled states, safe success/error feedback, and duplicate-click suppression. Attempt and transition notes are bounded by existing DTO validation. Actor identity is derived by the backend and is never supplied by the browser. Failed attempt submission retains the operator's note for correction/retry.

The detail drawer now shows customer/delivery information, item snapshots, totals, current state, assignee, attempt history/outcomes/channels, and safe operational notes.

## 7. Fulfillment actions

The UI now calls only the existing P1-5 Fulfillment Center routes for:

- safe item initialization from attributable reservation evidence;
- absolute picked quantities;
- absolute packed quantities;
- absolute shortage report/update;
- allowed canonical fulfillment transitions.

Client validation bounds integers before submission, while the backend remains authoritative for reservation, ordered, picked, packed, shortage, state, tenant, store, and warehouse checks. The UI cannot modify an inventory balance, create a synthetic reservation, or send an internal status field directly. `READY` is requested only through the canonical transition endpoint and remains blocked by backend shortage/completeness rules.

The detail view presents ordered, reserved, picked, packed, and shortage quantities with product/variant/SKU, warehouse, fulfillment state, readiness, shortage reason, and operational note.

## 8. Dashboard metrics

Added:

`GET /dashboard/stores/:storeId/overview`

It returns only exact canonical store-scoped counts:

- total orders;
- orders created today;
- awaiting confirmation;
- confirmed;
- fulfillment pending;
- fulfillment ready;
- shipments created;
- canonically delivered shipments;
- fulfillment items with a positive shortage.

Confirmation, fulfillment, shipment, and shortage counters are constrained to the current tenant/store and related non-deleted order. Latest orders are limited to ten and deterministically ordered. No metrics are estimated or fabricated.

## 9. Store-switch safety

All operations list/detail loaders cancel stale responses and clear mutation state on store changes. In addition, P1-7 tags loaded confirmation, fulfillment, shipping, and dashboard data with its originating store (or verifies the store embedded in the order projection) before it is eligible to render. This render-time check removes the prior-store row/detail flash that effect-only clearing can permit.

Mutation completions compare the originating store with the current store before updating UI state. Old-store drawers, assignee state, quantities, success/error notices, and pending confirmation dialogs are cleared.

## 10. RBAC behavior

- Shipping reads require `SHIPMENTS_READ`.
- Order list/detail requires `ORDERS_READ`.
- Confirmation retains distinct queue, detail, assignment, attempt, and transition permissions.
- Fulfillment retains distinct queue, detail, pick, pack, shortage, and transition permissions.
- Global project guards plus explicit route store IDs enforce tenant/store access.

The frontend hides the assignment control when its eligible-assignee request receives `403`. Other unavailable actions fail closed through the backend and show a sanitized error because the current auth payload does not include a complete permission set. No parallel frontend permission model was created.

## 11. API and security review

- Browser requests contain explicit `storeId` paths; tenant identity is derived from authenticated server context.
- New order and shipment reads use tenant/store predicates in their database queries.
- Cross-store/cross-tenant order detail resolves as not found.
- Shipment rows are scoped through both shipment tenant and order tenant/store.
- StoreAccessGuard can resolve every new route's `storeId` parameter.
- Canonical mutation endpoints derive actor identity and validate state/quantity DTOs.
- No client-authoritative shipment, confirmation, fulfillment, inventory, or order state write was introduced.
- No raw provider response, credential, token, webhook secret, authorization header, cookie, or sensitive log was added.
- API errors are converted through the existing safe frontend error boundary.
- No first-store or first-warehouse fallback was added.

The older compatibility order routes remain unchanged; the P1-7 operations UI uses only the new explicit store detail route.

## 12. Files changed

Backend:

- `apps/api/src/modules/confirmation-center/confirmation-center.controller.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.controller.spec.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.ts`
- `apps/api/src/modules/confirmation-center/confirmation-center.service.spec.ts`
- `apps/api/src/modules/dashboard/dashboard.controller.ts`
- `apps/api/src/modules/dashboard/dashboard.service.ts`
- `apps/api/src/modules/dashboard/dashboard.service.spec.ts`
- `apps/api/src/modules/orders/dto/query-order.dto.ts`
- `apps/api/src/modules/orders/orders.controller.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/orders/orders.service.spec.ts`
- `apps/api/src/modules/shipping/dto/shipment-operations.dto.ts`
- `apps/api/src/modules/shipping/shipment-operations.controller.ts`
- `apps/api/src/modules/shipping/shipment-operations.controller.spec.ts`
- `apps/api/src/modules/shipping/shipments.service.ts`
- `apps/api/src/modules/shipping/shipments-operations.service.spec.ts`
- `apps/api/src/modules/shipping/shipping.module.ts`

Frontend:

- `apps/web/src/components/operations/ConfirmationOperations.tsx`
- `apps/web/src/components/operations/FulfillmentOperations.tsx`
- `apps/web/src/components/operations/OperationsHome.tsx`
- `apps/web/src/components/operations/OrdersOperations.tsx`
- `apps/web/src/components/operations/ShippingOperations.tsx`
- `apps/web/src/components/ui/ConfirmDialog.tsx`
- `apps/web/src/lib/api/dashboard.ts`
- `apps/web/src/lib/api/operations.ts`
- `apps/web/src/lib/api/orders.ts`
- `apps/web/src/types/operations.ts`
- `apps/web/src/types/orders.ts`

Documentation:

- `docs/p1/P1-7-OPERATIONS-DATA-ACTIONS-COMPLETION.md`

## 13. Tests

Command:

```text
npm.cmd test --workspace=@amos/api -- --runInBand src/modules/shipping/shipment-operations.controller.spec.ts src/modules/shipping/shipments-operations.service.spec.ts src/modules/shipping/shipping-scope-security.spec.ts src/modules/orders/orders.service.spec.ts src/modules/dashboard/dashboard.service.spec.ts src/modules/confirmation-center/confirmation-center.service.spec.ts src/modules/confirmation-center/confirmation-center.controller.spec.ts src/modules/fulfillment-center/fulfillment-center.service.spec.ts src/modules/fulfillment-center/fulfillment-center.controller.spec.ts src/modules/operational-states/operational-state-transitions.service.spec.ts
```

Result: **10/10 suites PASS, 104/104 tests PASS, 0 snapshots**.

Coverage includes shipment route guards/permission/DTO bounds, tenant/store filters, pagination/order/filter behavior, projection redaction, order-detail isolation, canonical dashboard queries, confirmation RBAC/actions, fulfillment RBAC/absolute quantity and shortage rules, shipping scope security, and operational-state transition regressions.

The repository has no existing frontend unit-test runner for these components. No new test framework was introduced; frontend API wiring and store-switch type safety are covered by the production Next.js compile/type/lint gate, while backend services/guards remain covered by Jest.

## 14. Web build

Command: `npm.cmd run build --workspace=@amos/web`

Result: **PASS** — 25/25 static pages generated.

Three existing hook-dependency warnings remain in unrelated files:

- `src/components/orders/OrderDetailsPanel.tsx`
- `src/components/shipping/WilayaPricesTable.tsx`
- `src/components/ui/MediaUploader.tsx`

No P1-7 warning or build regression was introduced.

## 15. API build

Command: `npm.cmd run build --workspace=@amos/api`

Result: **PASS**.

## 16. Prisma and database status

Command: `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`

Result: **PASS** — schema is valid.

- `schema.prisma`: unchanged
- migrations: none created or modified
- database migrations: none run
- application data/backfills: none run
- database rows: untouched

## 17. Remaining unavailable data

- The persisted order address has a commune snapshot identifier, not a separately joined authoritative commune record; the UI displays the available snapshot value only.
- Shipment data remains internal persisted state; there is no live provider refresh, courier quote, label, webhook payload, or remote delivery status in this batch.
- The frontend auth context does not expose a complete effective-permission set, so proactive per-button RBAC visibility is limited. Backend authorization remains final and safe errors are rendered.
- Advanced shipment date-filter controls are not in this minimal UI; the backend contract already supports ISO date filtering.

## 18. Deferred work

- Live courier/provider integrations and shipment synchronization
- Courier credential/configuration UI
- Calling, SMS, WhatsApp, and external confirmation notifications
- Shipment creation/handoff workflow UI
- Advanced warehouse/package routing and barcode hardware
- Dedicated frontend interaction-test infrastructure
- Full visual/UX polish and responsive final review

## 19. HIGH/CRITICAL issues

No new HIGH or CRITICAL issue was found. No unresolved P1-7 HIGH/CRITICAL blocker remains.

## 20. Final verdict

**PASS**

P1-7 completes the requested safe operational data and action links while preserving canonical backend state machines, inventory authority, tenant/store/RBAC isolation, safe error handling, and the no-Prisma-change boundary.
