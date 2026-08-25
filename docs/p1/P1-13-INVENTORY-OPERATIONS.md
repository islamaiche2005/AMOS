# AMOS P1-13 — Inventory Operations

## Final verdict

**PASS**

P1-13 adds a store- and warehouse-scoped inventory operations boundary without changing Prisma or the database. Receipts, delta adjustments, and immediate same-store transfers update balances and durable movement evidence in one serializable transaction. The dashboard now exposes canonical balances, operational pick/pack evidence, reservations, warehouse filters, movement history, and confirmed stock-changing actions.

## 1. Baseline

- branch: `main`
- baseline commit: `8d8a3beedb552d3026b566ab8179abc17fecec82`
- tracked working tree at discovery: clean
- pre-existing untracked EverShop files: 17 under `research/platforms/evershop/`; untouched and unstaged

## 2. Readiness verdict

The Prisma gate is **unblocked**. Existing persistence already supports the required foundation:

- `Inventory` owns warehouse/variant balances and non-sellable counters;
- `InventoryReservation` stores attributable reservation evidence;
- `InventoryMovement` is the durable stock ledger;
- `InventoryAdjustment` stores explicit adjustment evidence;
- `InventoryTransfer` stores transfer lifecycle evidence;
- `FulfillmentItem` stores picked, packed, and shortage quantities;
- `OrderReturn` / `OrderReturnItem` store receiving, inspection, and disposition state.

The missing capability was a safe operational service/API, not a missing table. No schema edit or migration was justified.

### Readiness questions

1. **Physical stock source of truth:** `Inventory.onHand`, scoped by exact warehouse and product variant, is the sellable physical balance. `damaged`, `returned`, and `transit` remain separate non-sellable/operational counters.
2. **Available stock:** the P1-13 boundary enforces the stored projection `available = onHand - reserved - allocated`. A non-reconciling legacy row fails closed.
3. **Reserved stock:** `Inventory.reserved` is the aggregate balance; active `InventoryReservation` rows are the attributable evidence required by fulfillment.
4. **Packed stock:** picked/packed quantities are durably persisted by `FulfillmentItem` and derived for active `PICKING`, `PACKED`, and `READY` fulfillments. No second packed-stock counter was added.
5. **Damaged stock:** `Inventory.damaged` exists and is projected separately. P1-13 does not add a damage mutation workflow.
6. **Durable/auditable adjustments:** yes. P1-13 writes `InventoryAdjustment`, `InventoryMovement`, actor membership, and sanitized audit metadata.
7. **Stock ledger:** yes, `InventoryMovement` / `stock_movements`.
8. **Warehouse transfers:** yes, `InventoryTransfer`. P1-13 implements a deliberately narrow, immediate, atomic same-store transfer.
9. **Receiving:** yes, as a positive `PURCHASE` movement plus atomic balance update. The movement is the receipt evidence; no duplicate receipt ledger was introduced.
10. **Returns after inspection:** return state/disposition persistence exists and legacy `Order.status = RETURNED` does not restock. P1-13 does not automate return restocking; P1-14 must require received + inspected + classified evidence before an explicit movement.
11. **Multi-warehouse safety:** the new P1-13 boundary is safe and has no first-warehouse fallback. A pre-existing legacy order-reservation path remains a separately documented rollout dependency.
12. **Operational UI without Prisma:** yes; implemented using the current models.

## 3. Inventory source of truth

P1-13 uses one ownership model per `warehouseId + productVariantId`:

| State | Authority | Meaning |
|---|---|---|
| Physical / on hand | `Inventory.onHand` | Sellable physical units in the warehouse |
| Reserved | `Inventory.reserved` + active `InventoryReservation` | Units promised but not physically consumed |
| Allocated | `Inventory.allocated` | Existing reserved operational projection, currently not mutated by P1-13 |
| Available | `Inventory.available` | Persisted projection of on-hand minus reserved and allocated |
| Picked / packed | active `FulfillmentItem` sums | Operational progress; not a second physical balance |
| Damaged | `Inventory.damaged` | Non-sellable units; excluded from available |
| Returned / inspection pending | `Inventory.returned` plus return state evidence | Not sellable until future inspected disposition logic |
| In transit / incoming | existing `Inventory.transit` / `incoming` | Operational visibility; not sellable availability |

Every P1-13 write checks that counters are non-negative safe integers and that the availability projection reconciles before making a change.

## 4. Warehouse architecture

New routes require an explicit `storeId` and verify tenant, store, active warehouse, operational status, soft-deletion state, product/variant ownership, and exact inventory relation.

- `GET /stores/:storeId/inventory/warehouses`
- `GET /stores/:storeId/inventory/warehouses/:warehouseId`

Warehouse listing is bounded, paginated, deterministic by name then ID, and includes canonical inventory sums and low-stock counts. Warehouse detail computes its totals directly and does not depend on a paginated list.

Legacy warehouses with `storeId = null` are ignored by the P1-13 runtime. No warehouse is selected or created implicitly.

## 5. Inventory list/read model

`GET /stores/:storeId/inventory` supports bounded pagination, product/variant/SKU search, exact warehouse filter, and canonical status filter. Ordering is deterministic by `updatedAt DESC, id ASC`.

Each safe row projects product, variant, SKU, warehouse, on-hand, reserved, allocated, available, active picked/packed/shortage totals, damaged, returned-inspection-pending, thresholds, status, active reservation count, and timestamps. It excludes unit cost, supplier information, customer PII, movement metadata, credentials, and provider payloads.

`GET /stores/:storeId/inventory/:inventoryId` adds at most 25 active reservation records and explicitly reports truncation. Ordinary inventory operations never mutate reservation rows.

## 6. Reservation integration

P1-13 preserves P1-5 evidence rules:

- aggregate `reserved` alone is not fulfillment attribution;
- fulfillment initialization still requires an active, unexpired `InventoryReservation` for the exact inventory/order item (or the already-approved unambiguous order-level case);
- P1-13 reads active reservations but offers no direct reservation mutation UI/API;
- receipts, adjustments, and transfers do not release, synthesize, or reassign reservations.

The existing legacy `OrdersService` confirmation path still changes aggregate reservation counters without creating attributable rows. P1-13 does not fabricate or backfill that evidence.

## 7. Receiving

`POST /stores/:storeId/inventory/receipts` requires an explicit warehouse, product variant, positive integer quantity, and optional bounded reference/note. The service:

1. validates store, warehouse, and variant ownership;
2. finds or safely creates the unique warehouse/variant inventory row;
3. verifies balance reconciliation;
4. increments on-hand and available using an optimistic version condition;
5. writes a `PURCHASE` movement with before/after quantities, actor, reference, and note;
6. commits everything in one serializable transaction;
7. records sanitized operational audit metadata.

Concurrent create/update conflicts retry with a fresh transaction up to three attempts.

## 8. Adjustments

`POST /stores/:storeId/inventory/:inventoryId/adjustments` is delta-only. Zero and fractional quantities fail. Reasons are restricted to existing `CYCLE_COUNT`, `FOUND`, `SHRINKAGE`, and `EXPIRED` vocabulary; sign semantics prevent a positive shrinkage/expiry or negative found adjustment.

A decrease must leave `onHand >= 0` and `available >= 0`, so active reservations/allocations cannot be consumed by a manual adjustment. The transaction writes both `InventoryAdjustment` and `InventoryMovement`; cycle counts also update `lastCountAt`.

The prior product-variant stock override is closed. Variant creation accepts only zero initial stock, variant updates may echo an unchanged aggregate stock projection for compatibility, and any actual stock change is rejected. No first-warehouse fallback remains in that path.

## 9. Transfers

`POST /stores/:storeId/inventory/transfers` implements a narrow immediate transfer:

- source and destination must differ;
- both warehouses must be active and belong to the same tenant/store;
- variant must belong to that store;
- source available stock must cover the quantity;
- source on-hand/available decrement and destination on-hand/available increment are committed atomically;
- a `COMPLETED` `InventoryTransfer` plus `TRANSFER_OUT` and `TRANSFER_IN` movements are stored together;
- updates are ordered by inventory ID to reduce deadlock risk and protected by serializable retry/version checks.

Multi-step approval, packing, in-transit loss, partial receipt, and cross-store transfers are deferred rather than simulated.

## 10. Movement history

`GET /stores/:storeId/inventory/:inventoryId/movements` exposes the real durable ledger with bounded pagination and deterministic `timestamp DESC, id ASC` ordering. The safe projection includes type, signed quantity, before/after on-hand, reason, reference, bounded note, actor display name, and timestamp.

P1-13 creates evidence for `PURCHASE`, `ADJUSTMENT`/`CYCLE_COUNT`, `TRANSFER_OUT`, and `TRANSFER_IN`. Existing reservation/release/sale movements remain visible when they were actually recorded. No fake pick/pack or historical reservation movement is inferred from current balances.

## 11. Damaged stock

Damaged stock is visible as the existing separate `Inventory.damaged` counter and never contributes to available. P1-13 intentionally does not expose a generic damage mutation because a safe damage/quarantine/disposition workflow needs a reviewed operational policy. A negative adjustment does not silently reclassify units as damaged.

## 12. Return boundary

P1-13 is read/preparation only for returns. It does not:

- restock on `Order.status = RETURNED`;
- turn `OrderReturn.RECEIVED` into sellable stock;
- infer inspection or disposition;
- decrement damaged or returned counters automatically.

P1-14 must perform explicit received, inspected, and classified checks before an inventory movement can make a restock disposition sellable.

## 13. Fulfillment integration

No P0/P1-5 state machine or fulfillment quantity behavior changed. Regression coverage confirms:

- fulfillment initialization still requires attributable reservation evidence;
- pick cannot exceed ordered/reserved quantity;
- pack cannot exceed picked quantity;
- shortage blocks `READY`;
- shipment handoff still requires canonical `READY`;
- P1-13 does not introduce inventory consumption and therefore cannot double-consume.

The existing atomic reservation-commit-at-shipping gap remains deferred.

## 14. Storefront availability

P1-10 continues to query only inventory rows whose warehouse belongs to the exact public store, tenant, active state, and non-deleted scope. It exposes only boolean `available` evidence. P1-13 adds no public warehouse stock totals, ledger details, costs, or reservations.

## 15. Concurrency

Receipts, adjustments, and transfers use `SERIALIZABLE` Prisma transactions with three bounded retries for serialization/unique conflicts. Balance writes use `updateMany` conditioned on the current inventory `version`; a zero-row update becomes a retryable conflict. Transfers update inventories in stable lexical ID order. Movement, adjustment/transfer evidence, and balance changes share the same transaction.

## 16. RBAC

The controller uses `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard`. Explicit permissions are:

- `inventory.read`
- `inventory.receive`
- `inventory.adjust`
- `inventory.transfer`

The existing `inventory.manage` remains for compatibility/warehouse administration; it is not used as the broad mutation permission for new stock actions. Backend permissions remain authoritative.

## 17. Audit and events

Each stock-changing transaction creates durable, actor-attributed stock evidence. After commit, the sanitized `AuditService` records store, warehouse/inventory/variant/transfer identifiers, delta, reason/reference, and movement evidence. No customer PII, credentials, provider secrets, costs, or raw payloads are logged.

No new durable outbox event contract was invented. External stock-event delivery is deferred until event names/consumers are reviewed; `InventoryMovement` remains the canonical internal stock history.

## 18. Security review

- all new routes have explicit store scope and StoreAccessGuard coverage;
- every service lookup repeats tenant/store/warehouse/product ownership checks;
- foreign inventory/warehouse/variant identifiers fail with scoped not-found/validation errors;
- no first-store or first-warehouse fallback exists in P1-13;
- negative/zero/fractional abuse is rejected;
- manual decreases cannot consume reserved/allocated units;
- clients cannot set tenant, actor, balance, status, movement type, timestamps, or transfer lifecycle;
- page/limit/search/note/reference inputs are bounded;
- responses omit costs, supplier data, secrets, provider payloads, and customer PII;
- the dashboard resets rows, warehouse filter, detail, mutations, and feedback immediately on store change and ignores late responses from a previous store.

## 19. UI routes and behavior

- `/dashboard/inventory` now uses the existing AMOS operations shell and explicit dashboard store context.
- the previous `/dashboard/inventory/[id]` legacy page redirects to the safe store-scoped inventory workspace.
- warehouse selector, search, status filter, pagination, stock table, low-stock status, detail drawer, active reservations, and the latest 20 movements are connected to real APIs.
- receive, adjust, and transfer forms are available from an exact inventory detail and require confirmation dialogs.
- errors are passed through the shared safe API error mapper; raw backend errors are not rendered.

The frontend-design skill was applied by retaining the established dark Arabic operations system, typography, compact data treatment, drawer pattern, and confirmation primitive rather than introducing a separate inventory visual language.

## 20. Files changed

1. `apps/api/src/modules/inventory/dto/inventory-operations.dto.ts`
2. `apps/api/src/modules/inventory/inventory-operations.controller.ts`
3. `apps/api/src/modules/inventory/inventory-operations.controller.spec.ts`
4. `apps/api/src/modules/inventory/inventory-operations.service.ts`
5. `apps/api/src/modules/inventory/inventory-operations.service.spec.ts`
6. `apps/api/src/modules/inventory/inventory.module.ts`
7. `apps/api/src/modules/products/variants.service.ts`
8. `apps/api/src/modules/products/variants-inventory-authority.spec.ts`
9. `apps/web/src/app/dashboard/inventory/page.tsx`
10. `apps/web/src/app/dashboard/inventory/[id]/page.tsx`
11. `apps/web/src/components/operations/InventoryOperations.tsx`
12. `apps/web/src/components/operations/OperationsPrimitives.tsx`
13. `apps/web/src/lib/api/inventory.ts`
14. `apps/web/src/lib/design-system.ts`
15. `packages/shared/src/permissions/constants.ts`
16. `packages/shared/src/permissions/metadata.ts`
17. `docs/p1/P1-13-INVENTORY-OPERATIONS.md`

No EverShop research file was changed.

## 21. Tests and exact counts

Focused inventory authority command covers the new service/controller, DTO/RBAC boundary, concurrency retry, warehouse/store isolation, receipts, adjustments, transfers, safe projections, and product-variant authority.

- focused inventory authority: **28 passing tests** across 3 suites
- full targeted P1-13 regression set: **180 passing tests** across 13 suites
- included checkout, orders, order commercial integrity, fulfillment center, shipment handoff, storefront availability, and operational-state transitions
- failed tests: **0**

No destructive E2E or database-reset test ran.

## 22. Builds and validation

- `@amos/shared` build: PASS
- `@amos/api` production build: PASS
- `@amos/web` production build: PASS
- Prisma validate: PASS
- Prisma migration status: 17 migrations, database up to date, 0 pending
- `git diff --check`: PASS

The web build retains three pre-existing React hook dependency warnings in `OrderDetailsPanel.tsx`, `WilayaPricesTable.tsx`, and `MediaUploader.tsx`; none is introduced by P1-13.

## 23. Prisma, migration, and database status

- Prisma schema changed: **NO**
- migration created/applied: **NO**
- manual SQL/backfill/seed/reset/db push: **NO**
- local status target: `localhost:5432 / amos_dev / public`
- applied migrations: **17**
- pending migrations: **0**
- application data modified by P1-13 verification: **NO**

## 24. Deferred work

- reviewed forward-only order reservation orchestration that creates attributable reservation/movement evidence;
- atomic idempotent reservation commitment at the approved physical shipping point;
- historical inventory reconciliation/repair policy for rows that fail the canonical availability equation;
- damage/quarantine/disposition mutation workflow;
- return receiving/inspection/restock workflow (P1-14);
- multi-step transfers with approval, packing, transit, partial receiving, loss, and cancellation;
- supplier purchase orders, landed cost, lot/serial/expiry tracking, bin locations, barcode hardware, and cycle-count sessions;
- dedicated product selector for receiving stock not yet represented by an inventory row;
- reviewed durable outbox stock-event contracts and external consumers.

## 25. Remaining HIGH / CRITICAL findings

- **HIGH — pre-existing reservation attribution gap:** legacy `OrdersService` confirmation changes aggregate reserved/available counters without an attributable `InventoryReservation` or stock movement. P1-5 already made fulfillment fail closed, and P1-13 does not fabricate evidence. A reviewed transaction-aware cutover remains a rollout dependency.
- **HIGH — pre-existing inventory commitment gap:** the canonical `commitReservation` aggregate operation exists but is not atomically wired to fulfillment/shipment. P1-13 creates no second consumption path, avoiding double consumption.
- **CRITICAL:** none introduced or newly discovered by P1-13.

P1-13 passes because the implemented inventory operations are scoped, durable, auditable, concurrency-protected, compatible with fulfillment/storefront safety, and do not conceal either pre-existing fail-closed rollout dependency.
