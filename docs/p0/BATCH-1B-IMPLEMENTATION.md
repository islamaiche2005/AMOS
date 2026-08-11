# Phase 0 — Batch 1B implementation

## Scope

Added the internal `OperationalStateTransitionsService` and module. It accepts
an explicit tenant/store scope for every operation and uses a Prisma transaction
for each transition.

## Transition matrices

- Confirmation: `PENDING -> ATTEMPTING -> CONFIRMED|REJECTED|EXPIRED`.
- Fulfillment: `UNALLOCATED -> RESERVED -> PICKING -> PACKED -> READY -> RELEASED`, with cancellation before release.
- Return: `REQUESTED -> IN_TRANSIT -> RECEIVED -> INSPECTED -> RESTOCKED|DAMAGED|CLOSED`.
- COD: `COD_EXPECTED -> COD_COLLECTED -> COD_UNSETTLED -> COD_READY_FOR_PAYOUT -> COD_SETTLED`.
- Shipment: canonical transition persists `canonicalStatus`, raw provider fact,
  legacy `Shipment.status`, and `ShipmentStatusHistory` atomically.

## Compatibility and inventory

`Order.status` is not changed. Existing `OrdersService.updateStatus` remains
the current reservation/release owner. The new fulfillment service therefore
does not create a second ledger or duplicate inventory effects. Return state
does not automatically make inventory sellable; movement/restock disposition
integration remains an explicit follow-up because it needs a reviewed command
over existing inventory infrastructure.

COD settlement is independent of shipment delivery; a delivered shipment does
not settle COD. The service has no provider, outbox, app runtime, endpoint,
checkout, or frontend changes. Audit records use the existing non-durable audit
service; durable domain events remain deferred to Batch 1C.

## Validation

- `npm.cmd run build`: PASS (existing three web Hook warnings).
- `operational-state-transitions.service.spec.ts`: PASS (11 tests).
- Shipping manager and provider registry regressions: PASS (8 tests).
- Combined targeted result: PASS (19 tests, 3 suites).
- No broad auto-fix lint or E2E suite was run.

The mocked transition tests cover valid and invalid confirmation, fulfillment,
return, COD, and canonical-shipment changes; confirmation/history writes;
shipment event-id deduplication; explicit tenant/store scoped lookup rejection;
unchanged `Order.status`; no direct inventory ledger access; and transaction
failure propagation without a success audit. The pre-existing orders-service
test fixture remains excluded because it lacks its required `EventEmitter`
provider; this is pre-existing test fixture debt, not a Batch 1B regression.

## Final decision

**PASS.** No transition-design defect or new regression was found. Batch 1C,
outbox, app runtime, providers, checkout, and frontend work remain out of
scope and have not been started.

## Rollback

Revert the module import and transition-service files. No schema or migration
was changed. Do not remove Batch 1A persistence tables.
