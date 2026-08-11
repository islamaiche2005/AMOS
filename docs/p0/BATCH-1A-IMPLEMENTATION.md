# Phase 0 — Batch 1A implementation

## Status

**PASS.** The exact Batch 1A migration was applied and verified only against
the project local development database (`amos_dev` at `localhost:5432`). No
production or remote database was used.

## Scope completed

- Additive confirmation, fulfillment, return, and COD operational persistence.
- Additive canonical/raw shipment status fields and history metadata.
- Tenant/store/order/warehouse/shipment relations and query indexes needed by
  those records.
- No application service, checkout, inventory, provider, outbox, app-runtime,
  or frontend flow was changed.

## Models added

1. `OrderConfirmation`
2. `ConfirmationAttempt`
3. `OrderFulfillment`
4. `OrderReturn`
5. `OrderReturnItem`
6. `CodSettlement`

## Existing models extended

- `Tenant`
- `Store`
- `Order`
- `ProductVariant`
- `OrderItem`
- `Warehouse`
- `Shipment`
- `ShipmentStatusHistory`

## Enums added

- `ConfirmationStatus`
- `FulfillmentStatus`
- `ReturnStatus`
- `ReturnDisposition`
- `CodStatus`

## Migration

`packages/database/prisma/migrations/20260811120000_p0_batch_1a_operational_states/migration.sql`

The migration is additive: it creates the five enums and six tables, adds
nullable shipment/status-history metadata, adds indexes and foreign keys, and
backfills `Shipment.canonicalStatus` and
`ShipmentStatusHistory.canonicalStatus` from the existing `status` values.
The static destructive-SQL scan found no `DROP`, `TRUNCATE`, `RENAME`, or
`DELETE FROM` statement. `ON DELETE` clauses are referential actions only.

Prisma `migrate dev --create-only` was initially unavailable because the local
PostgreSQL server was offline. After starting the repository's documented
Docker Compose infrastructure, `npm.cmd run migrate:deploy
--workspace=@amos/database` applied the exact checked-in chain to local
`amos_dev`: Prisma found 10 migrations and applied
`20260811120000_p0_batch_1a_operational_states` successfully. No migration
SQL was changed during verification.

Read-only catalog inspection confirmed the six Batch 1A tables, the three new
`shipments` columns, the four new `shipment_status_history` columns, and all
five new enum types. No business rows were inspected.

## Compatibility behavior

- `Order.status` is unchanged in name, type, default, and all current flows.
- `Shipment.status` is unchanged. `canonicalStatus` is an additive projection
  initialized from the legacy value for existing rows; provider raw status is
  nullable.
- Inventory models and behavior (`InventoryReservation`, `InventoryMovement`)
  are untouched. No second inventory ledger exists.
- No existing order/checkout/shipping/finance service reads or writes the new
  state records in this batch.

## Files changed

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20260811120000_p0_batch_1a_operational_states/migration.sql`
- `docs/p0/BATCH-1A-IMPLEMENTATION.md`

## Validation

| Command | Result |
| --- | --- |
| `npx.cmd prisma format --schema docs/p0/BATCH-1A-schema.candidate.prisma` | PASS |
| `npx.cmd prisma validate --schema docs/p0/BATCH-1A-schema.candidate.prisma` | PASS |
| `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma` | PASS |
| `npm.cmd run generate --workspace=@amos/database` | PASS |
| `npm.cmd run build` | PASS; three pre-existing React hook dependency warnings |
| Shipping manager unit suite | PASS (4 tests) |
| Shipping provider registry unit suite | PASS (4 tests) |
| Orders service unit suite | Existing failure: missing `EventEmitter` provider in its Nest test module; 8 assertions did not execute |
| `npm.cmd run migrate:deploy --workspace=@amos/database` | PASS: 10 migrations found; Batch 1A applied to local `amos_dev` only |
| `npx.cmd prisma migrate status --schema packages/database/prisma/schema.prisma` | PASS: database schema is up to date |
| Post-migration catalog inspection | PASS: tables, columns, and enums present; no business data read |
| Post-migration shipping manager + provider registry suites | PASS (8 tests) |

The repository's broad lint script was not run because it uses `--fix`; Batch
0 established 78 pre-existing API lint errors.

## Rollback

Before applying the migration to an environment, rollback is a normal Git
revert of the schema, migration directory, and this document.

After application, do not run a destructive down migration. Use a new
forward-only corrective migration: stop writing the new records, retain the
tables and audit data, and remove their application usage only in a later
approved batch.

## Verification environment

The documented local workflow used was:

`docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis`

Both local containers reported healthy. PostgreSQL was reachable at
`localhost:5432`; the resolved Prisma target was local `amos_dev`.

Do not begin Batch 1B or any state-machine service cutover without separate
owner approval.
