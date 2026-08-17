# P1-9A — Order Commercial Integrity Prisma Review

## 1. Baseline

- Branch: `main`
- Baseline commit: `f1d2da4904adf492b4d3338a90602a20a09ae56e`
- Applied database migration count before P1-9A: 16
- P1-9A is a schema and review-only migration step.
- Database migration status for this change: **NOT APPLIED**

## 2. Verified persistence gaps

Read-only reconfirmation established that:

- `Store.nextOrderSeq Int @default(1000)` already exists but is not yet used by order creation.
- `Order.orderNumber String @unique` already exists and remains unchanged.
- `OrderItem.variantName String?` already exists and requires application population rather than another field.
- `Order` had no durable checkout idempotency key hash or request hash.
- `OrderItem` had no immutable selected-attribute evidence.
- `Order` had no dedicated immutable discount or checkout shipping snapshot.
- Existing `ShippingQuoteSnapshot` is shipment-scoped and is not a substitute for checkout-time order evidence.

## 3. Exact `Order` fields added

```prisma
orderSequence              Int?
checkoutIdempotencyKeyHash String?
checkoutRequestHash        String?
discountSnapshot           Json?
shippingSnapshot           Json?
```

All five fields are nullable. No default or backfill is defined, so existing orders remain valid and retain unknown historical values as `NULL`.

## 4. Exact `OrderItem` field added

```prisma
selectedAttributes Json?
```

The existing `variantName` field remains unchanged. P1-9 application work will populate it for new orders.

## 5. Exact unique indexes

```prisma
@@unique([storeId, orderSequence], map: "orders_store_order_sequence_key")
@@unique([tenantId, storeId, checkoutIdempotencyKeyHash], map: "orders_tenant_store_checkout_idempotency_key")
```

The existing global `orderNumber @unique` constraint remains unchanged. No existing index or constraint is replaced.

## 6. Nullable legacy behavior

- Existing orders are not numbered again and receive no synthetic sequence.
- Existing orders receive no synthetic idempotency or snapshot values.
- New non-checkout order paths may retain `NULL` checkout hashes.
- New application code is responsible for populating sequence and commercial snapshots where required.
- No field is changed to `NOT NULL` in P1-9A.

## 7. Idempotency key hash design

`checkoutIdempotencyKeyHash` will store a SHA-256 or equally strong deterministic cryptographic hash of the raw `Idempotency-Key`. The raw key must never be persisted, logged, placed in audit metadata, or included in durable events.

Uniqueness is scoped by `tenantId + storeId + checkoutIdempotencyKeyHash`; there is no global idempotency namespace.

## 8. Request hash purpose

`checkoutRequestHash` will represent a canonical normalized request plus the relevant tenant, store, actor, and customer context.

Later application behavior is expected to be:

- Same scoped key hash and same request hash: replay the existing order result.
- Same scoped key hash and different request hash: fail closed.
- Redis: optional acceleration only, never the durable authority.

P1-9A does not implement hashing or replay behavior.

## 9. Future `Store.nextOrderSeq` use

Later P1-9 application work will:

- Allocate `Store.nextOrderSeq` transactionally.
- Use `SERIALIZABLE` isolation and bounded retry where appropriate.
- Persist the allocated value in `Order.orderSequence`.
- Derive `orderNumber` deterministically while preserving its existing uniqueness constraint.
- Preserve all historical `orderNumber` values and never renumber old orders.

P1-9A does not change sequence allocation behavior.

## 10. Discount snapshot contract

The intended application-validated shape is:

```json
{
  "version": 1,
  "couponId": "string-or-null",
  "code": "string-or-null",
  "type": "string-or-null",
  "configuredValue": "decimal-string-or-null",
  "appliedAmount": "decimal-string",
  "freeShippingApplied": false
}
```

Prisma `Json` does not enforce this contract. The application must construct and validate it. No arbitrary coupon object or executable/configuration data may be stored.

## 11. Shipping snapshot contract

The intended application-validated shape is:

```json
{
  "version": 1,
  "deliveryMode": "HOME-or-STOP_DESK",
  "amount": "decimal-string",
  "currency": "DZD",
  "wilayaId": "string",
  "wilayaCode": 16,
  "commune": "string-or-null",
  "storeShippingProviderId": "string-or-null",
  "explicitFreeShipping": false,
  "freeShippingSource": "RULE-or-COUPON-or-null",
  "lines": [
    {
      "productId": "string",
      "productVariantId": "string",
      "ruleId": "string",
      "amount": "decimal-string",
      "explicitFreeShipping": false
    }
  ]
}
```

The snapshot must never contain provider credentials, provider configuration, raw external payloads, executable data, or secret values.

## 12. Selected attributes contract

`selectedAttributes` will contain a minimal deterministic array/object of the selected attribute and value evidence available at order creation. Application code will sort entries by stable identifiers before persistence. It will not copy an arbitrary Product or ProductVariant object.

## 13. Shipping fingerprint remains deferred

AMOS checkout currently resolves and commits shipping within one server-authoritative request rather than accepting a previously issued quote in a separate quote/accept protocol. Persisting a dedicated fingerprint now would not add a meaningful validation boundary beyond the immutable shipping snapshot. A fingerprint should be reconsidered when a multi-step quote acceptance flow is introduced.

## 14. Migration path

`packages/database/prisma/migrations/20260817100000_p1_9_order_commercial_integrity/migration.sql`

The SQL was prepared directly as a review-only migration because generating from migration history would require a shadow/development database. No database-backed migration command was used.

## 15. Exact SQL summary

- `ALTER TABLE "orders"`: add five nullable columns.
- `ALTER TABLE "order_items"`: add one nullable `JSONB` column.
- Create `orders_store_order_sequence_key` as a unique two-column index.
- Create `orders_tenant_store_checkout_idempotency_key` as a unique three-column index.

Totals:

- Tables altered: 2
- Columns added: 6
- Unique indexes added: 2

## 16. Destructive-operation scan

The migration contains none of the following:

- `DROP TABLE`
- `DROP COLUMN`
- `DROP INDEX`
- `DELETE`
- `UPDATE`
- `INSERT` backfill
- `TRUNCATE`
- `NOT NULL` conversion
- Existing constraint or index replacement
- Historical renumbering
- Enum creation or alteration
- Unrelated table changes

Result: **no destructive operation found**.

## 17. PostgreSQL NULL uniqueness review

Both indexes use standard PostgreSQL unique-index semantics. The SQL does not contain `NULLS NOT DISTINCT`.

Consequences:

- Multiple historical rows with `orderSequence = NULL` remain valid.
- Multiple rows with `checkoutIdempotencyKeyHash = NULL` remain valid.
- A non-null sequence is unique only within its store.
- A non-null idempotency hash is unique only within its tenant and store.
- The same sequence or key hash may validly occur in another store.

## 18. Prisma format result

`npx.cmd prisma format --schema packages/database/prisma/schema.prisma`: **PASS**.

Unrelated whitespace-only formatter churn was removed so the final schema diff remains limited to the approved models and fields.

## 19. Prisma validation result

`npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**.

## 20. Database status

**NOT APPLIED**.

No migration deploy, migrate dev, db push, reset, seed, manual database statement, backfill, or database repair was executed. The development database remains at its prior 16 applied migrations.

## 21. Exact P1-9A files changed

1. `packages/database/prisma/schema.prisma`
2. `packages/database/prisma/migrations/20260817100000_p1_9_order_commercial_integrity/migration.sql`
3. `docs/p1/P1-9A-ORDER-COMMERCIAL-INTEGRITY-PRISMA-REVIEW.md`

## 22. EverShop research files

The 17 pre-existing untracked files under `research/platforms/evershop/` were not read for migration generation, edited, deleted, moved, staged, or otherwise modified by P1-9A.

## 23. Final verdict

**SAFE TO APPLY LOCALLY**
