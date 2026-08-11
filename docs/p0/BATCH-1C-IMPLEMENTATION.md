# Phase 0 — Batch 1C implementation

## Completed scope

The approved additive `OutboxEventStatus` and `OutboxEvent` model was migrated
as `20260811104809_p0_batch_1c_durable_outbox` and verified on local `amos_dev`.
No second migration was created.

The canonical envelope includes event ID/type/version/time, tenant/store scope,
aggregate identity, actor/correlation metadata, and minimal previous/new state
payload. No credentials, tokens, or customer PII are included.

The five operational transitions write one durable event inside the same Prisma
transaction as state/history:

- `order.confirmation.changed.v1`
- `order.fulfillment.changed.v1`
- `order.return.changed.v1`
- `order.cod.changed.v1`
- `shipment.status.changed.v1`

Outbox failure therefore rejects the transaction and prevents success audit.
Existing `Order.status`, inventory ownership, EventEmitter, BullMQ, workflows,
and external provider behavior remain unchanged.

## Processor policy

`OutboxProcessor` atomically claims only eligible `PENDING` rows using a
conditional update, providing practical concurrent-claim protection and
at-least-once delivery. Successful dispatch sets `PROCESSED` and `processedAt`.
Failures persist `lastError`, increment attempts, and schedule bounded
exponential backoff capped at one hour. The fifth attempt becomes
`DEAD_LETTER`. Consumers must remain idempotent; the event ID is stable.

## Tests and build

- Operational transitions: PASS.
- Outbox writer: PASS.
- Outbox processor: PASS.
- Shipping manager and provider registry: PASS.
- Combined targeted result: **24/24 tests, 5 suites passed**.
- Production build: PASS; existing three web Hook warnings remain.

Final verification added a transition-level confirmation rollback test. It
mocks `OutboxService.write()` to reject, verifies the same Prisma transaction
callback is used, asserts the transition rejects with the original error, and
confirms no success audit is recorded. Final targeted result: **25/25 tests,
5 suites passed**.

## Limitations and rollback

The dispatcher is an internal foundation only; external webhook/provider
delivery, App Runtime, DHD, checkout, and frontend work are deferred. Rollback
is forward-only: stop the processor and consumers, retain outbox audit rows,
and deploy a corrective migration or code change if required. Do not drop the
outbox table or reset the database.
