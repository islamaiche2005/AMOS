# P0-F1 Data Correctness & Tenant Isolation

## Verdict

**PASS**

The remaining P0-F1 blockers were remediated without a Prisma schema change, migration, database write, dependency change, commit, or push.

## Baseline

- Branch: `main`
- Baseline commit: `a2e84e687c3ac09b151350cba4f84749bf9cfa11`
- P0-F1A dependency: complete, committed, and pushed before this work
- P0-F1A Meta tenant-isolation regression: 7 suites / 23 tests passed in this verification
- Pre-existing untracked `docs/p0/P0-FINAL-REVIEW.md`: not modified and excluded from this work

## Root causes and remediation

### 1. Legacy returned-order inventory safety

Root cause: `OrdersService.updateStatus` shared one branch for cancellation and physical return. When a previously reserved order moved to `RETURNED`, the branch decremented `reserved` and incremented `available`, making returned stock sellable before receiving, inspection, and disposition.

Remediation:

- Reservation release remains limited to `CANCELLED`.
- Legacy `Order.status = RETURNED` remains supported and records `returnedAt`, but performs no inventory read or mutation.
- Canonical return receipt, inspection, `DAMAGED`, and `RESTOCKED` state transitions remain operational-state facts and do not bypass the inventory domain.
- Sellable stock can change only through a separate explicit inventory adjustment/movement operation after an approved disposition. No automatic return-to-inventory orchestration was added in P0-F1.

Compatibility: `Order.status` was neither removed nor repurposed. Cancellation reservation release behavior remains intact.

### 2. Notification tenant/user ownership

Root cause: `NotificationsService.markAsRead` accepted tenant/user context but performed an ID-only `notification.update`.

Remediation:

- The mutation now runs transactionally with `id + tenantId + userId` on `updateMany`.
- A non-owned or missing target returns the same safe `NotFoundException` behavior.
- The returned notification is fetched with the same ownership predicate.
- Existing bulk mark-read already used `tenantId + userId`; focused coverage now locks that filter in place.

### 3. First-store / first-warehouse fallback

Root cause:

- Shipping company creation selected `store.findFirst({ tenantId })` and silently configured whichever tenant store Prisma returned first.
- Shipment creation selected `warehouse.findFirst({ tenantId })`, independently of the order's assigned store and warehouse.

Remediation:

- `CreateCompanyDto.storeId` is required. The requested store must match `id + tenantId` and must not be deleted.
- Omitted company `storeId` fails closed before a store/provider write.
- Shipment creation derives the warehouse only from the already tenant-scoped order's `warehouseId` and validates `id + tenantId + order.storeId + active + not deleted`.
- An order without an assigned warehouse, or with an out-of-scope warehouse, fails closed.
- The shipment-for-order cost lookup also includes `tenantId`.

Read-only scans found no `stores[0]`, `warehouses[0]`, or `.at(0)` fallback in the affected shipping production paths. Remaining `findFirst` calls in shipping use explicit entity/scope predicates rather than arbitrary first-record selection.

### 4. Finance advertising-cost tenant isolation

Root cause: `updateAdvertisingCost` read and updated `OrderFinancial` by globally unique `orderId` while ignoring its `tenantId` parameter. `OrderFinancial` has no direct tenant field, but has a required owning `Order` relation.

Remediation:

- Ownership is enforced through `order: { tenantId }` on the initial lookup, guarded update, and return lookup.
- The operation runs in one transaction.
- `updateMany` rechecks ownership at mutation time and must affect exactly one row.
- Cross-tenant and missing records fail with the same safe not-found result.
- `processOrderFinance` now preserves any existing advertising cost only through the owning tenant-scoped order relation.
- Existing finance summary/transaction reads remain scoped through `Order.tenantId`.

No schema change was necessary because `OrderFinancial.orderId` is unique and its required `Order` relation supplies authoritative tenant ownership. Store ownership is inherited from the already scoped order.

### 5. OrdersService test fixture

Root cause: the unit module omitted the required `EventEmitter2` constructor dependency, so all tests failed during dependency injection before exercising business behavior. Several inventory assertions also referenced obsolete `availableStock` / `reservedStock` field names and an obsolete reserve-on-create expectation.

Remediation:

- Added a narrow `EventEmitter2` test double.
- Updated inventory fixtures/assertions to current `available` / `reserved` fields.
- Preserved the approved inventory policy: order creation validates availability but reservation begins on confirmation.
- Added explicit legacy-return and cancellation regression coverage.

Result: the complete OrdersService suite executes normally and passes 9/9 tests.

## Files changed

- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/orders/orders.service.spec.ts`
- `apps/api/src/modules/operational-states/operational-state-transitions.service.spec.ts`
- `apps/api/src/modules/notifications/services/notifications.service.ts`
- `apps/api/src/modules/notifications/services/notifications-security.spec.ts`
- `apps/api/src/modules/shipping/shipping-companies.service.ts`
- `apps/api/src/modules/shipping/shipments.service.ts`
- `apps/api/src/modules/shipping/shipping-scope-security.spec.ts`
- `apps/api/src/modules/finance/services/finance-mvp.service.ts`
- `apps/api/src/modules/finance/services/finance-mvp.service.spec.ts`
- `docs/p0/P0-F1-DATA-CORRECTNESS-TENANT-ISOLATION.md`

## Verification

| Suite | Result | Tests |
|---|---:|---:|
| OrdersService | PASS | 9/9 |
| Notification security/ownership | PASS | 6/6 |
| Shipping scope security | PASS | 6/6 |
| Finance MVP tenant isolation | PASS | 5/5 |
| Operational-state transitions | PASS | 15/15 |
| Shipping manager + provider registry | PASS | 8/8 |
| P0-F1A integrations + marketing regression | PASS | 23/23 |
| **Total** | **PASS** | **72/72** |

No inventory-specific unit spec existed in the repository. Return/inventory separation is therefore covered at both affected entry points: the legacy OrdersService suite and the canonical operational-state suite.

Production API build:

- Command: `npm.cmd run build --workspace=@amos/api`
- Result: PASS (`npx nest build`)

Repository integrity:

- `git diff --check`: PASS
- Broad auto-fix lint: not run
- Destructive E2E/reset commands: not run

## Prisma, migrations, and database

- Prisma schema modified: NO
- Migration created or applied: NO
- `migrate dev`, `migrate deploy`, `db push`, or `migrate reset`: NOT RUN
- Database rows modified: NO
- Marketing legacy backfill: NOT RUN
- Credential repair/migration: NOT RUN

## Tenant-isolation verification

- Notification mutation: `id + tenantId + userId`
- Shipping store selection: explicit `storeId + tenantId`
- Shipment warehouse selection: trusted order `warehouseId + tenantId + order.storeId`
- Finance advertising-cost read/write: `orderId + Order.tenantId`
- Finance controller tenant context: unchanged and continues to flow into the service
- P0-F1A Meta upserts/reads: retained regression suite passes 23/23
- Secrets/credentials introduced: NONE

## Remaining risks and deferred work

- Legacy `Order.status` remains a compatibility projection and is not the canonical return state machine.
- P0-F1 deliberately does not automate the approved `RESTOCKED` disposition into an inventory movement. A future explicitly authorized return/inventory orchestration must use the existing inventory ledger/service and preserve inspection/disposition evidence; until then, the safe behavior is to leave stock unavailable.
- Legacy P0-F1A marketing rows with `tenantId = NULL` remain intentionally unowned and were not backfilled.
- The pre-existing `docs/p0/P0-FINAL-REVIEW.md` remains outside this change set.

No new HIGH or CRITICAL regression was found.
