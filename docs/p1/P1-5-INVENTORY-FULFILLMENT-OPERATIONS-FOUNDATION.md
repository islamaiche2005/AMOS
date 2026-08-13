# AMOS P1-5 — Inventory & Fulfillment Operations Foundation

Date: 2026-08-13

## Final verdict

**PASS**

The operational foundation is safe and additive. `FulfillmentItem` is the durable item-level operational record, the P0 fulfillment transition service remains the only status authority, shipment creation now requires canonical `READY`, and ambiguous legacy inventory attribution fails closed. No new schema or migration was created during P1-5C.

## 1. Baseline

- Branch: `main`
- Baseline commit: `9d9a7a48fa50e7c189159676a6c2c734c4721e1f`
- P0: PASS
- P1-1 through P1-4: PASS
- P1-5A: `SAFE TO APPLY LOCALLY`
- P1-5B: `LOCAL MIGRATION APPLIED SAFELY`
- Local development database confirmed by P1-5B: `localhost:5432/amos_dev`, schema `public`
- Migration count after P1-5B: 15

## 2. Migration dependency

P1-5C uses the approved additive model and migration prepared in P1-5A:

- model: `FulfillmentItem`
- migration: `packages/database/prisma/migrations/20260813120000_p1_5_fulfillment_items/migration.sql`

P1-5C did not edit the approved schema delta, create a second migration, backfill rows, synthesize reservations, seed data, run `db push`, reset a database, or execute manual SQL. The migration was already applied to the official local development database during P1-5B.

## 3. Architecture

The new `FulfillmentCenterModule` is an operational layer around existing authorities:

1. explicit tenant/store/order/warehouse scope is resolved;
2. an order is initialized only from attributable active reservation evidence;
3. absolute pick, pack, and shortage quantities are written to `FulfillmentItem` in serializable Prisma transactions;
4. readiness invariants are checked from durable item state;
5. all status changes delegate to `OperationalStateTransitionsService`;
6. the canonical P0 transition writes its existing durable outbox event;
7. provider-neutral shipment creation is available only from canonical `READY`.

The module never writes `OrderFulfillment.status` directly and never emits a duplicate canonical fulfillment event.

## 4. Files changed

Approved P1-5A persistence files retained:

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20260813120000_p1_5_fulfillment_items/migration.sql`
- `docs/p1/P1-5A-FULFILLMENT-ITEM-PRISMA-REVIEW.md`

P1-5C application files:

- `apps/api/src/app.module.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.module.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.controller.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.service.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.types.ts`
- `apps/api/src/modules/fulfillment-center/dto/fulfillment-center.dto.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.service.spec.ts`
- `apps/api/src/modules/fulfillment-center/fulfillment-center.controller.spec.ts`
- `apps/api/src/modules/shipping/shipments.service.ts`
- `apps/api/src/modules/shipping/shipping-scope-security.spec.ts`
- `packages/shared/src/permissions/constants.ts`
- `packages/shared/src/permissions/metadata.ts`
- `docs/p1/P1-5-INVENTORY-FULFILLMENT-OPERATIONS-FOUNDATION.md`

## 5. Initialization behavior

`POST /fulfillment-center/stores/:storeId/:orderId/initialize` is idempotent for already-valid records and uses a serializable transaction.

Initialization requires:

- the order belongs to the explicit tenant and store and is not deleted;
- canonical confirmation is `CONFIRMED` or `NOT_REQUIRED`;
- the order has an explicitly assigned active warehouse in the same tenant/store;
- each order item has a product variant;
- exact inventory exists for the tenant, assigned warehouse, and variant;
- each line has active, unexpired, attributable reservation evidence;
- reserved aggregate quantity remains sufficient for the reservation;
- any existing fulfillment/item relations agree with the order, warehouse, inventory, and reservation.

No partial initialization can commit when another line fails because all item creation is inside the same Prisma transaction.

## 6. Reservation attribution policy

The resolver prefers a reservation whose `referenceId` equals the exact `OrderItem.id`. An order-level reference is accepted only when exactly one order line uses that variant and exactly one eligible order-level reservation exists. Multiple candidates, repeated variant lines, missing evidence, expired reservations, non-`CREATED` reservations, and reservation/inventory mismatches fail closed.

`inventoryReservationId @unique` prevents one reservation from being attached to two fulfillment items. No aggregate `Inventory.reserved` value is treated as ownership evidence by itself.

## 7. Legacy reservation gap

The existing legacy `OrdersService` confirmation path directly increments `Inventory.reserved` and decrements `Inventory.available`; it does not create an attributable `InventoryReservation` or inventory movement. P1-5C does not modify that path and does not fabricate historical evidence.

Consequences:

- affected legacy and newly confirmed orders fail initialization with a clear operational error;
- they remain unchanged and are never guessed into a warehouse/reservation relationship;
- a separate reviewed, forward-only reservation orchestration cutover is required before this center can be the default path for those orders.

Implementing that cutover here was rejected as materially risky: the existing inventory application service is not transaction-client aware, and a multi-line order could otherwise partially reserve or double-reserve stock.

## 8. Pick semantics

Pick requests use idempotent absolute quantities, not deltas. Every request:

- runs at Prisma `SERIALIZABLE` isolation;
- is allowed only in canonical `PICKING`;
- rejects duplicate item IDs in one request;
- requires the item to belong to the exact fulfillment/order;
- revalidates tenant/store/warehouse/inventory/reservation evidence;
- requires a non-negative safe integer;
- requires picked quantity not to exceed ordered or attributable reserved quantity;
- prevents picked quantity from falling below packed quantity;
- generates `pickedAt` on the server;
- writes no inventory balance or movement.

Serialization conflicts produce a retryable conflict response rather than a lost update.

## 9. Pack semantics

Pack requests also use absolute quantities in serializable transactions. Packing is allowed only in `PICKING`, is scoped to the exact item, requires non-negative integers, and cannot exceed the durable picked quantity. A positive pack before picking fails closed. `packedAt` is server-generated, and packing itself does not mutate inventory.

## 10. Shortage semantics

Shortage is represented only by item-level `shortageQuantity > 0`; no new fulfillment enum was added.

- quantity is an absolute non-negative integer;
- quantity cannot exceed ordered quantity;
- picked plus shortage cannot exceed ordered quantity;
- a positive shortage requires a bounded reason;
- operational note and reason are bounded and sanitized;
- `shortageReportedAt` is generated by the server;
- setting quantity to zero clears reason and timestamp;
- shortage does not cancel the order, change confirmation, or alter inventory;
- shortage cannot be changed after `READY`, `RELEASED`, or `CANCELLED`.

## 11. READY validation

Before `PACKED` or `READY`, the service requires:

- every order item has exactly one initialized fulfillment item;
- there is no extra/cross-order item relation;
- no item has an active shortage;
- every item is fully picked;
- every item is fully packed;
- active reservation and inventory evidence remains consistent.

After validation, the service calls `OperationalStateTransitionsService.transitionFulfillment`. Invalid transition-matrix requests propagate from that canonical service. The fulfillment center has no direct status-update code.

## 12. Inventory consumption lifecycle

AMOS already has a canonical inventory aggregate and `commitReservation` use case. That operation confirms the reservation, reduces `reserved` and `onHand`, and records a `SALE` inventory movement. No current order/fulfillment/shipment orchestration calls it atomically with a fulfillment transition.

P1-5C deliberately does not introduce a second consumption path. Pick, pack, shortage, READY, and shipment handoff do not decrement balances. A separately reviewed atomic orchestration boundary is required to connect the existing commit use case to the approved physical fulfillment/shipping point with idempotency across multi-item orders.

## 13. Shipment handoff

`POST /fulfillment-center/stores/:storeId/:orderId/create-shipment`:

- requires canonical fulfillment `READY`;
- requires full packing and no shortage;
- uses the server actor and exact scoped order;
- supplies no client-selected shipment status;
- invokes the existing provider-neutral `ShipmentsService`;
- emits no courier network call in this batch;
- is protected by both fulfillment-transition and shipment-create permissions.

`ShipmentsService.createShipmentForOrder` now independently verifies `READY` plus tenant/store/order/warehouse agreement before checking or creating a shipment. Repeated creation remains blocked by the existing active-shipment check.

## 14. Queue and read model

The queue is capped at 100 records per page, ordered by `createdAt ASC, id ASC`, and filtered using explicit tenant/store scope. It supports:

- fulfillment state;
- exact scoped warehouse;
- date range;
- order reference;
- shortage yes/no;
- ready yes/no.

The read model includes order reference/states, delivery mode and Wilaya/commune identifiers, assigned warehouse, product/variant/SKU, ordered/reserved/picked/packed/shortage quantities, safe inventory/reservation evidence, and operational timestamps. It excludes customer name, phone, street address, credentials, provider payloads, order metadata, and unrelated PII.

## 15. RBAC and API boundary

The module uses `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard` with explicit `storeId`. DTOs validate bounded arrays, UUIDs, integer quantities, enum transitions, booleans, dates, and bounded text. Tenant ID, actor ID, timestamps, inventory IDs, reservation IDs, shipment status, and shipping amount cannot be supplied by the client.

New permissions:

- `fulfillment.queue.read`
- `fulfillment.detail.read`
- `fulfillment.pick`
- `fulfillment.pack`
- `fulfillment.shortage`
- `fulfillment.transition`

Initialization uses transition authority. Shipment handoff requires both `fulfillment.transition` and `shipments.create`. Owner/Admin inheritance continues through the existing role/permission model; no parallel RBAC system was introduced.

## 16. Tenant/store/warehouse isolation

Every read/write uses the explicit tenant and store. Warehouse access additionally requires the exact assigned warehouse, store ownership, active status, and non-deleted state. Fulfillment, order item, inventory, reservation, and order identifiers are cross-checked. No first-store or first-warehouse fallback exists. Foreign tenant/store/order/warehouse identifiers return a scoped not-found or validation failure before a write.

## 17. Audit and events

Initialization, pick, pack, shortage, and shipment handoff use the existing sanitized audit service. Audit metadata contains only operational IDs and quantity changes—no customer PII, credentials, or provider payloads.

Canonical transition events remain owned by `OperationalStateTransitionsService`, including its existing durable outbox write. P1-5C emits no duplicate fulfillment event and adds no external notifications.

## 18. Return safety

P1-5C contains no return-stock restoration code. The existing regression that legacy `Order.status = RETURNED` changes only the legacy timestamp and does not make inventory sellable remains green. Receiving, inspection, disposition, and an explicit inventory movement remain prerequisites for future restock behavior.

## 19. Tests and exact counts

Focused P1-5C command:

```text
npm.cmd test --workspace=@amos/api -- --runInBand src/modules/fulfillment-center src/modules/shipping/shipping-scope-security.spec.ts
```

- suites: 3/3 PASS
- tests: 42/42 PASS
- new fulfillment-center suites: 34 tests
- shipping scope suite includes the READY and warehouse-mismatch defense-in-depth checks

Full requested safe module regression:

```text
npm.cmd test --workspace=@amos/api -- --runInBand src/modules/fulfillment-center src/modules/operational-states src/modules/orders src/modules/shipping
```

- suites: 20/20 PASS
- tests: 141/141 PASS
- includes fulfillment center, canonical operational transitions/outbox behavior, orders and return safety, shipping manager/registry/providers/security, retry, webhook, and pricing tests
- `npm.cmd test --workspace=@amos/api -- --runInBand src/modules/inventory --passWithNoTests`: PASS with 0 suites because there are no standalone Jest spec files under the current inventory module; its no-negative/no-mutation boundaries are exercised by P1-5C service assertions and the existing order regression suite
- RBAC failure and DTO rejection are exercised by `fulfillment-center.controller.spec.ts`

No destructive E2E or database reset test was run.

## 20. Build and validation

- shared permissions package build: PASS
- production API build: PASS
- Prisma validation: PASS
- `git diff --check`: PASS
- file-scoped, non-fixing ESLint: new fulfillment-center files PASS; the combined touched-file check reports one pre-existing `@typescript-eslint/no-unused-vars` finding for the unused `payload` in `shipments.service.ts` (present at baseline and traced to older commits)

No broad auto-fix lint command was run.

## 21. Prisma and database status

- Prisma schema change: approved P1-5A additive model only
- migration: `20260813120000_p1_5_fulfillment_items`
- local P1-5B status: applied safely; 15 migrations; database up to date
- P1-5C new migration: none
- P1-5C database writes/backfill/seed/repair: none
- production/remote database access: none

## 22. Deferred work

- forward-only transaction-safe order reservation orchestration;
- atomic, idempotent multi-line reservation commitment at the approved physical fulfillment/shipping boundary;
- repair/backfill policy for historical aggregate-only reservations (requires explicit owner review);
- package splitting, wave picking, bin/location routing, staff assignment, barcode hardware, and advanced warehouse routing;
- courier selection/API dispatch and label workflows;
- frontend fulfillment center UI;
- return receiving/inspection/disposition UI and orchestration.

## 23. Remaining HIGH/CRITICAL issues

- **HIGH — existing legacy reservation attribution gap:** the current legacy order confirmation path does not create `InventoryReservation`; affected orders are safely blocked from initialization. This is pre-existing and not a P1-5C regression, but it is a rollout dependency.
- **HIGH — existing inventory commit orchestration gap:** the canonical commit use case exists but is not atomically connected to fulfillment/shipment transitions. P1-5C avoids double consumption by making no inventory balance change. This requires a separately reviewed orchestration decision before end-to-end warehouse rollout.
- **CRITICAL:** none introduced or discovered in the P1-5C implementation.

The foundation passes because both known gaps fail closed, no unverifiable history is fabricated, no second inventory ledger/consumption path exists, and every implemented operational invariant and regression gate passes.
