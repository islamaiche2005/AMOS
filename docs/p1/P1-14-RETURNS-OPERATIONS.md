# AMOS P1-14 — Returns Operations

## 1. Baseline

- Branch: `main`
- Baseline commit: `cd68a5ec29330851bff8a0d55fd242add4653deb`
- P0 closed; P1-1 through P1-13 approved as PASS.
- The 17 pre-existing untracked EverShop research files were treated as out of scope and left untouched and unstaged.

## 2. Readiness gate

| Question | Finding |
| --- | --- |
| Durable return entity | **YES.** `OrderReturn` is the durable case record. |
| Multiple attempts per order | **YES.** `Order.returns` is one-to-many and there is no unique `orderId` on `OrderReturn`. |
| Exact order-item reference | **YES.** `OrderReturnItem.orderItemId` references `OrderItem`. |
| Partial quantity | **YES.** Each return item has an integer `quantity`; prior non-cancelled return quantities can be summed per order item. |
| Return transit separate from shipment | **YES.** `ReturnStatus.IN_TRANSIT` is independent of `ShipmentStatus`. |
| Inspection represented | **YES.** `RECEIVED`, `INSPECTED`, and `inspectedAt` exist. |
| Sellable/damaged persisted | **YES, with a bounded policy.** `OrderReturnItem.disposition` persists `RESTOCK` or `DAMAGED`; inventory has separate `returned` and `damaged` buckets. |
| Inventory ledger support | **YES.** `InventoryMovement` supports `RETURN`/`DAMAGE` and `InventoryReferenceType.RETURN`. |
| COD can remain distinct | **YES.** The detail view presents COD settlement evidence separately and return operations never mutate it. |
| Safe without Prisma changes | **YES.** Exact full-case receipt plus one supported disposition per return line is safely representable. |

The readiness verdict was **NO PRISMA BLOCKER**. Per-unit split disposition inside one existing return line is not representable; it is explicitly deferred rather than approximated.

## 3. Return persistence

`OrderReturn` remains the lifecycle authority and `OrderReturnItem` remains the item/quantity authority. No replacement return model, inventory ledger, or status column was introduced. New cases persist exact order-item and variant evidence and can optionally reference a shipment belonging to the same order.

## 4. Lifecycle

The implementation reuses the canonical return transition matrix:

`REQUESTED → IN_TRANSIT → RECEIVED → INSPECTED → CLOSED`

Existing `RESTOCKED` and `DAMAGED` compatibility states remain valid inputs to `CLOSED`, but P1-14 records mixed item outcomes on each return item and therefore does not collapse a mixed case into one case-level disposition. `CANCELLED` is preserved by the canonical model and is not exposed as a new P1-14 action.

Shipment delivery, commerce order, fulfillment, and COD states remain separately owned. Return operations do not write any of them.

## 5. Eligibility

Creation is tenant/store scoped and requires an active explicit store. It loads the exact order, items, and shipment evidence in the transaction. An order is returnable only with canonical delivered/return evidence from the order or a related shipment. A supplied shipment must belong to that order.

## 6. Item quantities

The service rejects duplicate item identifiers, non-positive/non-integer quantities, untraceable order items, and quantities above the remaining purchased quantity after all prior non-cancelled return cases. The client never supplies the authoritative remaining quantity.

Receipt is intentionally full-case and exact in P1-14: every case line and its exact expected quantity must be supplied. This prevents ambiguous partial receipt with the current timestamp-only case persistence.

## 7. Receiving

Receipt requires an explicit active warehouse belonging to the same tenant/store. A serializable transaction:

1. reloads the scoped case;
2. reconciles exact case lines;
3. validates the canonical `IN_TRANSIT → RECEIVED` transition;
4. conditionally claims the return status;
5. writes return-receipt inventory movements through the canonical inventory service;
6. writes `order.return.changed.v1` to the durable outbox.

Identical repeat receipt into the same warehouse is idempotent. A repeat specifying another warehouse fails closed.

## 8. Inspection

Inspection requires a fully received case and exact classification of every case line. P1-14 accepts only the two stock buckets safely represented by the current model: `RESTOCK` and `DAMAGED`. `QUARANTINE`, `RETURN_TO_VENDOR`, and `DISPOSE` are rejected until their inventory semantics are separately designed.

The case claim, item disposition updates, inventory reclassification, movement evidence, and durable event share one serializable transaction. Identical repeat inspection is idempotent; a conflicting repeat is rejected.

## 9. Disposition

- `RESTOCK`: inspected quantity leaves the `returned` bucket and increases `onHand` and `available`.
- `DAMAGED`: inspected quantity leaves the `returned` bucket and increases only `damaged`; `onHand` and `available` do not increase.
- Mixed disposition is supported across distinct return lines, including lines for the same variant.
- Per-unit split disposition within a single return line is deferred because current persistence stores one disposition per line.

## 10. Inventory integration

The implementation extends `InventoryOperationsService`; it does not write raw balances from the controller and does not create a second mutation system. Every balance update uses tenant/store/warehouse/variant ownership checks and optimistic `Inventory.version` claims inside the outer serializable return transaction.

Receipt produces a `RETURN` movement referenced to the return case and marks the movement as `RETURNED_INSPECTION`; it changes only `Inventory.returned`. Inspection produces `RETURN` movement evidence for sellable reintegration and `DAMAGE` movement evidence for damaged classification. Retries roll back the whole transaction before retrying, preventing double credit.

## 11. Shipment integration

A canonical shipment linked to the order may be used as delivered/return-transit evidence and appears in return detail with only safe canonical status, tracking reference, and evidence timestamp. No provider payload, credentials, network call, or DHD/Yalidine-specific status mapping was added. Unknown provider statuses are not interpreted here.

## 12. CRM integration

The P1-12 CRM already counts structured, non-cancelled `OrderReturn` evidence scoped by tenant and store and includes it in the bounded delivery sample. That canonical behavior was reused and regression-tested. No scoring or auto-blacklisting was added.

## 13. COD boundary

Return detail shows COD settlement state only as independent evidence and explicitly labels it unaffected by return state. Creating, receiving, inspecting, or closing a return does not imply COD collection, settlement, reversal, or final revenue. Reconciliation is deferred to the future finance/COD batch.

## 14. RBAC

The module adds explicit project permissions:

- `returns.read`
- `returns.manage`
- `returns.receive`
- `returns.inspect`

Routes use `AuthGuard`, `TenantGuard`, `PermissionGuard`, and `StoreAccessGuard`, with explicit `storeId`. Backend permissions remain authoritative.

## 15. Audit

Creation, transit, receipt, inspection, and close actions call the existing sanitized `AuditService` with actor, tenant/store, return ID, safe bounded reason/note, warehouse, quantities, dispositions, and movement identifiers. No credentials, provider payloads, or raw customer records are included. Durable state and inventory evidence do not depend on the post-commit audit call: the outbox and movement records are inside the transaction.

## 16. Concurrency and idempotency

Return creation, lifecycle claims, receipt, and inspection use `SERIALIZABLE` transactions with a bounded three-attempt retry for Prisma `P2034`/`P2002`. Status changes use scoped `updateMany` compare-and-set claims. Inventory updates use optimistic versions. Durable outbox insertion is within the same transaction, so its failure prevents a logical success response and post-commit audit.

## 17. Legacy compatibility

No historical data is backfilled or fabricated. Legacy orders/shipments with return-like statuses remain readable through existing paths, while new operational actions require a structured `OrderReturn`. Legacy order detail tolerates no return records. Existing return enum values and canonical transition behavior remain intact.

## 18. Security review

- Every lookup is tenant/store scoped; no first-store or first-warehouse fallback exists.
- Warehouses and variants are revalidated in the exact target store.
- Quantities and dispositions are server validated; the API exposes no raw inventory balance input.
- Return operations never write shipment, fulfillment, commerce order, or COD states.
- List queries are paginated at a maximum of 100 and deterministically ordered.
- Notes/reasons and search terms are bounded. Phone search was deliberately omitted.
- Queue/detail results use masked phone and bounded commercial/operational projections; provider payloads and secrets are absent.

## 19. UI

`/dashboard/returns` adds a return-operations workspace in the existing P1 operations shell. It provides bounded list/filter/pagination, store-safe refresh, a five-stage lifecycle rail, item and immutable snapshot detail, warehouse context, safe shipment/COD evidence, timeline, receive, inspect, transit, and close actions. Inventory-affecting operations use confirmation dialogs and disable duplicate submissions. Store changes immediately clear prior-store data and mutation state.

The visual treatment follows the existing dashboard system while giving returns one domain-specific element—the lifecycle rail—rather than redesigning the shell.

## 20. Files changed

Production/API:

- `apps/api/src/app.module.ts`
- `apps/api/src/modules/inventory/inventory-operations.service.ts`
- `apps/api/src/modules/operational-states/operational-state-transitions.service.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/returns/dto/return-operations.dto.ts`
- `apps/api/src/modules/returns/return-operations.controller.ts`
- `apps/api/src/modules/returns/return-operations.service.ts`
- `apps/api/src/modules/returns/return-operations.types.ts`
- `apps/api/src/modules/returns/returns.module.ts`

Tests:

- `apps/api/src/modules/inventory/inventory-operations.service.spec.ts`
- `apps/api/src/modules/orders/orders.service.spec.ts`
- `apps/api/src/modules/returns/return-operations.controller.spec.ts`
- `apps/api/src/modules/returns/return-operations.service.spec.ts`

Web/shared:

- `apps/web/src/app/dashboard/returns/page.tsx`
- `apps/web/src/components/operations/OperationsPrimitives.tsx`
- `apps/web/src/components/operations/OrdersOperations.tsx`
- `apps/web/src/components/operations/ReturnsOperations.tsx`
- `apps/web/src/lib/api/returns.ts`
- `apps/web/src/lib/design-system.ts`
- `apps/web/src/types/orders.ts`
- `packages/shared/src/permissions/constants.ts`
- `packages/shared/src/permissions/metadata.ts`

Documentation:

- `docs/p1/P1-14-RETURNS-OPERATIONS.md`

## 21. Tests and counts

PASS.

- Focused P1-14 return/controller/inventory gate: **48/48 tests across 3 suites**.
- Full targeted regression gate for returns, inventory, fulfillment, shipping, orders, CRM, and operational states: **265/265 tests across 32 suites**.
- The expected retry-engine error logs were assertions from safe unit-test fixtures; no suite failed.

## 22. Shared build

**PASS** — `npm.cmd run build --workspace=@amos/shared`.

## 23. API build

**PASS** — `npm.cmd run build --workspace=@amos/api`. The first sandboxed attempt could not clean `apps/api/dist` (`EPERM`); the identical approved build with normal filesystem access passed without a compilation error or source change.

## 24. Web build

**PASS** — `npm.cmd run build --workspace=@amos/web`. The build generated `/dashboard/returns`. It reported three pre-existing React hook dependency warnings in unrelated `OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader` files; none is a P1-14 regression.

## 25. Prisma validation

**PASS** — `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`. No schema edit was made.

## 26. Migration status

**PASS** — read-only status resolved to `localhost:5432 / amos_dev / public`, found **17** migrations, and reported the database schema up to date with **0 pending**. Docker Desktop and the existing `amos-postgres` container were started because the local engine was initially unavailable; no migration was applied.

## 27. Database changes

None. P1-14 creates no migration, runs no seed/backfill, and performs no manual or destructive database operation.

## 28. Deferred work

- Per-unit split disposition inside one return line.
- Partial receipt persistence and receiving-session records.
- Missing/rejected/quarantine/vendor-return/disposal stock buckets.
- Courier-specific return status mapping, labels, or network calls.
- Full refund, COD reversal, revenue recognition, and finance reconciliation.
- Return editing/cancellation UI and an order-detail return-request composer.
- Historical return backfill or inferred timelines.

## 29. HIGH/CRITICAL findings

No new HIGH or CRITICAL issue was identified. The unsupported per-unit split and additional disposition buckets are bounded capability gaps, not silently approximated. Existing unrelated legacy inventory/reservation gaps remain outside P1-14.

## 30. Verdict

**PASS.** Canonical eligibility, exact item-level quantity protection, inspection-gated reintegration, sellable/damaged separation, ledger evidence, scoped RBAC/audit, concurrency/idempotency, order/CRM visibility, tests, builds, Prisma validation, migration status, and Git integrity all satisfy the P1-14 gate. No Prisma or database change and no new HIGH/CRITICAL issue were introduced.
