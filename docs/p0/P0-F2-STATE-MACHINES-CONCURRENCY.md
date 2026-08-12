# P0-F2 State Machines & Concurrency

## Verdict

**PASS**

P0-F2 remediates the approved shipment, outbox, and App Runtime blockers without a Prisma schema change, migration, database write, dependency change, commit, or push.

## Baseline

- Branch: `main`
- Baseline commit: `ffdfbf109c7e73a5b28574818dc8efe37aa4686a`
- P0-F1/P0-F1A: complete, committed, and pushed before this work
- Pre-existing untracked `docs/p0/P0-FINAL-REVIEW.md`: not modified and excluded

## 1. Canonical shipment transition matrix

Root cause: the Batch 1B transition service validated confirmation, fulfillment, return, and COD state machines, but shipment transitions only rejected a duplicate state. Any non-duplicate `ShipmentStatus` could become canonical.

The matrix now uses only the 16 existing Prisma `ShipmentStatus` values:

| Current state | Allowed next states |
|---|---|
| `DRAFT` | `PENDING`, `CREATED`, `CANCELLED`, `FAILED` |
| `PENDING` | `CREATED`, `WAITING_PICKUP`, `PICKED_UP`, `IN_TRANSIT`, `AT_SORTING_CENTER`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `CANCELLED`, `FAILED`, `LOST`, `DAMAGED` |
| `CREATED` | `WAITING_PICKUP`, `PICKED_UP`, `IN_TRANSIT`, `AT_SORTING_CENTER`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `CANCELLED`, `FAILED`, `LOST`, `DAMAGED` |
| `WAITING_PICKUP` | `PICKED_UP`, `IN_TRANSIT`, `AT_SORTING_CENTER`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `CANCELLED`, `FAILED`, `LOST`, `DAMAGED` |
| `PICKED_UP` | `IN_TRANSIT`, `AT_SORTING_CENTER`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RETURNING`, `FAILED`, `LOST`, `DAMAGED` |
| `IN_TRANSIT` | `AT_SORTING_CENTER`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RETURNING`, `FAILED`, `LOST`, `DAMAGED` |
| `AT_SORTING_CENTER` | `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RETURNING`, `FAILED`, `LOST`, `DAMAGED` |
| `OUT_FOR_DELIVERY` | `DELIVERED`, `DELIVERY_FAILED`, `RETURNING`, `FAILED`, `LOST`, `DAMAGED` |
| `DELIVERY_FAILED` | `OUT_FOR_DELIVERY`, `RETURNING`, `RETURNED`, `FAILED`, `LOST`, `DAMAGED` |
| `DELIVERED` | `RETURNING`, `RETURNED` |
| `RETURNING` | `RETURNED`, `FAILED`, `LOST`, `DAMAGED` |
| `RETURNED`, `FAILED`, `CANCELLED`, `LOST`, `DAMAGED` | none (terminal) |

Forward jumps are explicit because provider polling/webhooks can first observe a later state after intermediate facts were missed. Backward transitions and terminal-to-active transitions fail. `AT_SORTING_CENTER -> IN_TRANSIT` represents leaving a hub and is explicitly allowed. No new business state was invented.

Canonical mutation uses an atomic compare-and-set predicate (`id + tenantId + previous canonicalStatus`). A concurrent state change rejects with `ConflictException`; history and durable outbox writes therefore do not record a transition the caller did not own.

Duplicate canonical updates are idempotent. A duplicate carrying a provider raw status records only that raw fact/history and does not emit another durable state-change event. Event-ID duplicates remain idempotent.

## 2. Legacy shipment remediation

Root cause: manual update accepted an arbitrary string, provider sync wrote legacy `status` directly, and retry processing wrote `WAITING_PICKUP` directly. Shipment creation also initialized legacy status differently from the canonical default.

Remediation:

- Manual canonical input is runtime-validated against the Prisma enum and routed through `OperationalStateTransitionsService`.
- Provider sync normalizes known aliases (`SHIPPED`, `READY_FOR_PICKUP`, `FAILED_DELIVERY`, `CANCELED`) and routes the result through the same transition boundary.
- Unknown provider input is retained as `providerRawStatus` while canonical state remains unchanged.
- Retry processing updates provider package facts only, then routes state through the canonical boundary.
- New shipment creation is an initialization, not a transition; it now creates `status`, `canonicalStatus`, and initial history consistently as `WAITING_PICKUP`.
- Duplicate manual updates do not repeat legacy audit or ephemeral event side effects.
- Existing EventEmitter behavior remains for successful real state changes.

Static scan result: no production legacy path writes shipment canonical/legacy status directly after creation. Direct shipment updates outside the transition service only update package tracking facts. The transition service itself owns canonical/compatibility projection, raw fact history, and durable event persistence.

## 3. Outbox lease and recovery

Root cause: a claim changed `PENDING -> PROCESSING` without a recovery rule. Worker death after claim could strand an event forever.

Recovery uses existing persisted fields:

- `updatedAt` is the claim/lease timestamp.
- Lease duration is five minutes.
- An eligible `PENDING` row or stale `PROCESSING` row is claimed with one conditional `updateMany`.
- Claim atomically changes status to `PROCESSING`, increments `attempts`, and writes the lease timestamp.
- Fresh `PROCESSING` rows cannot be reclaimed.
- The conditional update permits only one racing worker to claim.
- Completion/failure uses `id + PROCESSING + attempts + lease timestamp` compare-and-set ownership. An expired/reclaimed worker cannot overwrite the newer owner.
- A stale crashed final attempt becomes `DEAD_LETTER` without starting an unapproved sixth dispatcher call.

This is persisted recovery and preserves at-least-once delivery. Consumers must continue using stable event IDs for idempotency.

## 4. Retry/attempt invariant

`attempts` means **real processing attempts started** and increments exactly when a worker successfully claims an event.

With `maxAttempts = 5`:

- claims produce attempts 1 through 5;
- failures 1 through 4 return to `PENDING`;
- failure 5 becomes `DEAD_LETTER`;
- success on attempt 5 becomes `PROCESSED`;
- a worker crash during attempt 5 dead-letters after the lease expires without dispatching attempt 6.

Existing bounded exponential timing is preserved: delay is `min(60 seconds * 2^attempts, 1 hour)`, giving 2, 4, 8, and 16 minutes after failures 1 through 4.

## 5. App installation concurrency

Root cause: install used a default-isolation `find active -> create` transaction. Concurrent requests could both observe no active row and create duplicates. The schema intentionally preserves historical `UNINSTALLED` rows and has no applicable simple unique constraint.

Remediation:

- Install now runs as a PostgreSQL/Prisma `Serializable` transaction.
- Both tenant-level (`storeId = NULL`) and exact store-level predicates participate in the serializable read/write conflict.
- In a concurrent empty-predicate race, PostgreSQL aborts one transaction rather than committing two active installations.
- Prisma `P2034` serialization/write conflicts map to deterministic `ConflictException`.
- Historical `UNINSTALLED` rows remain excluded from the active predicate, so reinstall remains supported.

This is a database-backed concurrency guarantee using the existing schema; it is not a frontend or in-memory lock.

## 6. App Runtime scope rules

Root cause: `scopedInstallation` omitted the `storeId` predicate when callers omitted `storeId`, allowing a tenant-only caller with a known ID to reach a store-scoped installation.

Rules now enforced:

- omitted or null `storeId` means exactly `storeId = NULL` (tenant-wide installation);
- a supplied store ID means exactly that store;
- a different store or tenant fails as not found;
- permission, subscription, health, lifecycle, configuration, and secret operations inherit the exact installation lookup;
- an event without `storeId` resolves only tenant-wide subscriptions;
- a store event resolves tenant-wide subscriptions plus that exact store, never another store or tenant.

## Files changed

- `apps/api/src/modules/operational-states/operational-state-transitions.service.ts`
- `apps/api/src/modules/operational-states/operational-state-transitions.service.spec.ts`
- `apps/api/src/modules/outbox/outbox.processor.ts`
- `apps/api/src/modules/outbox/outbox.processor.spec.ts`
- `apps/api/src/modules/app-runtime/app-runtime.service.ts`
- `apps/api/src/modules/app-runtime/app-runtime.service.spec.ts`
- `apps/api/src/modules/shipping/shipping.module.ts`
- `apps/api/src/modules/shipping/shipments.controller.ts`
- `apps/api/src/modules/shipping/shipments.service.ts`
- `apps/api/src/modules/shipping/shipments-status-security.spec.ts`
- `apps/api/src/modules/shipping/retry-engine.processor.ts`
- `apps/api/src/modules/shipping/retry-engine.processor.spec.ts`
- `apps/api/src/modules/shipping/shipping-scope-security.spec.ts`
- `docs/p0/P0-F2-STATE-MACHINES-CONCURRENCY.md`

## Tests and build

Required combined command:

`npm.cmd test --workspace=@amos/api -- --runInBand src/modules/operational-states src/modules/outbox src/modules/app-runtime src/modules/shipping`

| Scope | Result | Tests |
|---|---:|---:|
| Operational-state transitions | PASS | 20/20 |
| Outbox service + processor | PASS | 13/13 |
| App Runtime | PASS | 12/12 |
| Shipping (manager, registry, providers, webhooks, scope, status, retry) | PASS | 47/47 |
| **Combined** | **PASS** | **92/92 across 16 suites** |

Production API build:

- Command: `npm.cmd run build --workspace=@amos/api`
- Result: PASS

Repository integrity:

- `git diff --check`: PASS
- Broad auto-fix lint: not run
- Destructive E2E/reset commands: not run

## Prisma, migrations, and database

- Prisma schema modified: NO
- Migration created/applied: NO
- Database rows modified: NO
- `migrate dev`, `migrate deploy`, `db push`, `migrate reset`: NOT RUN
- Credential migration/repair: NOT RUN
- Marketing backfill: NOT RUN

## Static pass-gate classifications

- Initial shipment creation setting canonical + legacy + history together: **DOCUMENTED INITIALIZATION**, not a state transition.
- Raw provider fact update inside the validated transition service without canonical change: **NO ISSUE**.
- Pure `DefaultShipmentLifecycleService` with a separate, non-persisted lifecycle vocabulary: **P1+ harmonization debt**; it does not mutate Prisma shipment state.
- Fixed five-minute outbox lease without heartbeat: **P1+ operational enhancement** if future external handlers may legitimately run longer than five minutes.
- Direct AppInstallation writes outside `AppRuntimeService`: none found in production.

## Remaining risks

- At-least-once delivery can still invoke a consumer more than once when a worker completes external work after losing a lease. Event-ID idempotency remains mandatory.
- All active installation creation must continue to flow through the serializable App Runtime install method.
- Provider mappings retain multiple older domain vocabularies; the persistence boundary now normalizes them safely, but vocabulary consolidation is deferred.

No new HIGH or CRITICAL regression was found.
