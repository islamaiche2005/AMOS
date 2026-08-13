# AMOS P1-5A — Fulfillment Item Prisma Review

Date: 2026-08-13

## Final verdict

**SAFE TO APPLY LOCALLY**

The additive migration has been prepared and reviewed but has **not** been applied to any database.

## 1. Baseline commit

- Repository branch: `main`
- Baseline commit: `9d9a7a48fa50e7c189159676a6c2c734c4721e1f`
- Working tree at start: clean
- P0: PASS
- P1-1 through P1-4: PASS
- P1-5 implementation: blocked pending this persistence review

## 2. Exact model added

```prisma
model FulfillmentItem {
  id String @id @default(uuid())

  tenantId String
  tenant   Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  storeId String
  store   Store @relation(fields: [storeId], references: [id], onDelete: Cascade)

  fulfillmentId String
  fulfillment   OrderFulfillment @relation(fields: [fulfillmentId], references: [id], onDelete: Cascade)

  orderItemId String
  orderItem   OrderItem @relation(fields: [orderItemId], references: [id], onDelete: Restrict)

  inventoryId String?
  inventory   Inventory? @relation(fields: [inventoryId], references: [id], onDelete: Restrict)

  inventoryReservationId String?               @unique
  inventoryReservation   InventoryReservation? @relation(fields: [inventoryReservationId], references: [id], onDelete: Restrict)

  pickedQuantity   Int @default(0)
  packedQuantity   Int @default(0)
  shortageQuantity Int @default(0)

  shortageReason  String?
  operationalNote String?

  pickedAt           DateTime?
  packedAt           DateTime?
  shortageReportedAt DateTime?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([fulfillmentId, orderItemId])
  @@index([tenantId, storeId, fulfillmentId])
  @@index([fulfillmentId, shortageQuantity])
  @@index([inventoryId])
  @@map("fulfillment_items")
}
```

No fulfillment or inventory enum was changed. No new fulfillment status was added. Shortage remains an item-level operational exception represented by `shortageQuantity > 0` and must block `READY` in the future service layer.

## 3. Inverse relations

Only Prisma-required inverse relations were added:

- `Tenant.fulfillmentItems FulfillmentItem[]`
- `Store.fulfillmentItems FulfillmentItem[]`
- `OrderFulfillment.items FulfillmentItem[]`
- `OrderItem.fulfillmentItems FulfillmentItem[]`
- `Inventory.fulfillmentItems FulfillmentItem[]`
- `InventoryReservation.fulfillmentItem FulfillmentItem?`

The relation names were unused before this change and do not conflict with existing schema fields or relation names.

### Cardinality review

- `OrderFulfillment.orderId` is currently unique, so an order has at most one canonical fulfillment.
- `@@unique([fulfillmentId, orderItemId])` permits at most one operational record for an order item inside that fulfillment.
- Prisma correctly models the inverse on `OrderItem` as an array because `orderItemId` is not independently unique. The future service must verify that the order item belongs to the fulfillment's order; this cross-model invariant is not expressible by the current foreign keys.
- `inventoryReservationId @unique` gives a true optional one-to-one relation: one reservation can be attributed to at most one fulfillment item. PostgreSQL permits multiple NULL values, which is required for legacy or not-yet-attributed rows.
- The optional `Inventory` relation is safe as attribution evidence. It does not create or mutate an inventory balance or a second ledger.

## 4. Indexes and uniqueness

The migration adds:

- unique `inventoryReservationId` index;
- unique `(fulfillmentId, orderItemId)` index;
- `(tenantId, storeId, fulfillmentId)` scope/read index;
- `(fulfillmentId, shortageQuantity)` readiness/shortage index;
- `inventoryId` relation/lookup index.

All generated-style PostgreSQL identifiers are at most 63 bytes. No existing index or constraint is replaced.

## 5. Delete behavior

- Tenant, store, and fulfillment use `ON DELETE CASCADE`, matching the aggregate ownership of the operational row.
- Order item uses `ON DELETE RESTRICT`, preventing an independently referenced order line from being removed while operational evidence remains.
- Optional inventory and reservation references use `ON DELETE RESTRICT`, preserving attribution evidence and preventing silent orphaning.
- AMOS normally uses soft deletion for orders, warehouses, and products. Any future hard-delete orchestration must respect these restrictions and aggregate ordering.

These clauses define future referential behavior only; applying the migration does not delete any row.

## 6. Service-level invariants

No manual SQL `CHECK` constraint was added. P1-5 services must enforce transactionally:

- `pickedQuantity >= 0`;
- `packedQuantity >= 0`;
- `shortageQuantity >= 0`;
- picked quantity does not exceed ordered and safely attributable reserved quantity;
- packed quantity does not exceed picked quantity;
- shortage quantity does not exceed ordered quantity;
- fulfillment, order item, inventory, reservation, tenant, store, and warehouse ownership agree;
- the reservation references the correct order and inventory;
- any current shortage blocks canonical transition to `READY`;
- inventory commitment is idempotent and uses the existing inventory service/ledger.

Prisma foreign keys guarantee referenced-row existence, but the current schema does not provide clean composite keys for these cross-model ownership invariants. No unsafe composite foreign key was introduced.

## 7. Legacy reservation gap

Existing legacy order confirmation behavior may increment `Inventory.reserved` directly without creating an attributable `InventoryReservation` row. This review intentionally does not modify `OrdersService`, synthesize reservation records, or assign unverifiable history.

The future P1-5 runtime must fail closed when safe reservation evidence is missing. Any repair or reservation-orchestration cutover requires a separate reviewed implementation decision. No legacy row is backfilled or reinterpreted by this migration.

## 8. Migration path

`packages/database/prisma/migrations/20260813120000_p1_5_fulfillment_items/migration.sql`

The SQL was prepared directly from the validated additive schema delta, following the database-free workflow established by P1-4A. `prisma migrate dev --create-only` was not used because it can connect to and alter development or shadow database state.

## 9. Migration SQL summary

The migration contains exactly:

- one `CREATE TABLE fulfillment_items` statement;
- two unique indexes;
- three non-unique indexes;
- six foreign keys.

The new table contains required ownership/fulfillment/order-item columns, optional inventory/reservation columns, non-negative-by-service quantity fields defaulted to zero, optional operational text/timestamps, and creation/update timestamps.

## 10. Destructive-operation scan

Automated anchored scans found:

- `CREATE TABLE`: 1
- indexes: 5
- foreign keys: 6
- `DROP TABLE`: 0
- `DROP COLUMN`: 0
- DML `UPDATE`/`DELETE`/`INSERT`/`TRUNCATE`: 0
- `ALTER COLUMN`: 0
- `SET NOT NULL`: 0
- table/column rename: 0
- manual `CHECK` constraints: 0
- identifiers longer than PostgreSQL's 63-byte limit: 0

There is no data backfill, data rewrite, destructive alteration, NOT-NULL conversion on an existing table, or unexpected foreign-key/index replacement. Referential `ON DELETE` clauses are not migration-time delete operations.

## 11. Prisma validation

- `npx.cmd prisma format --schema packages/database/prisma/schema.prisma`: **PASS**
- `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**
- Prisma Client generation with Prisma 6.19.3: **PASS**
- `git diff --check`: **PASS**

The generated client exposes `FulfillmentItem` and its relations. Generated artifacts remain outside Git's tracked source changes.

## 12. Database status

**NOT APPLIED**

- No local database connection was used.
- No remote or production database connection was used.
- No migration command was run.
- No schema or row was modified in any database.
- No backfill, seed, reset, push, manual SQL, or repair utility was run.

## 13. Files changed

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20260813120000_p1_5_fulfillment_items/migration.sql`
- `docs/p1/P1-5A-FULFILLMENT-ITEM-PRISMA-REVIEW.md`

No operational service, controller, DTO, RBAC, inventory, order, fulfillment-transition, shipment, or frontend file was changed.

## 14. Final gate

The change is additive, creates no new fulfillment status or inventory ledger, preserves legacy rows without fabrication, validates successfully, contains no destructive/data-manipulation SQL, and has not touched any database.

**Final verdict: SAFE TO APPLY LOCALLY**
