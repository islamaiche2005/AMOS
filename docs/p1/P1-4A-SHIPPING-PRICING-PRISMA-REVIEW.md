# AMOS P1-4A — Shipping Pricing Prisma Review

Date: 2026-08-13

## Final verdict

**SAFE TO APPLY LOCALLY**

The migration has been prepared and reviewed but has **not** been applied to any database.

## 1. Baseline

- Repository branch: `main`
- Baseline commit: `b1f5fb082177aac88a2112e2e0c3eb610417ffec`
- Working tree at start: clean
- P0: PASS
- P1-1: PASS
- P1-2: PASS
- P1-3: PASS

## 2. Existing schema review

The existing `ShippingPricingRule` already contained tenant ownership, enabled/priority fields, legacy provider and geography strings, category/warehouse conditions, weight conditions, pricing components, calculation strategy, timestamps, and tenant indexes.

The approved names do not conflict with existing fields or relation names:

- legacy `providerId` remains separate from new `storeShippingProviderId`;
- legacy `wilaya` remains separate from new `wilayaId`;
- no existing `store`, `product`, `productVariant`, `wilayaRef`, or `storeShippingProvider` relation existed on this model;
- none of the required inverse-relation names existed on `Store`, `Product`, `ProductVariant`, `Wilaya`, or `StoreShippingProvider`.

All pre-existing fields, relations, indexes, and constraints remain unchanged.

## 3. Exact schema changes

`ShippingPricingRule` was extended additively with:

- nullable `storeId` and `Store` relation;
- nullable `productId` and `Product` relation;
- nullable `productVariantId` and `ProductVariant` relation;
- nullable `wilayaId` and `Wilaya` relation;
- nullable canonical `deliveryMode`;
- nullable `storeShippingProviderId` and `StoreShippingProvider` relation;
- `currency String @default("DZD")`;
- `isFreeShipping Boolean @default(false)`.

No field was removed, renamed, repurposed, or made more restrictive.

## 4. Enum added

```prisma
enum ShippingPricingDeliveryMode {
  HOME
  STOP_DESK
}
```

The legacy universal `DeliveryType.HOME/OFFICE` enum remains unchanged. New shipping pricing rules use only the canonical HOME/STOP_DESK vocabulary.

## 5. Relations added

The following optional relations were added to `ShippingPricingRule`:

- `store` → `Store`, cascade on hard store deletion;
- `product` → `Product`, cascade on hard product deletion;
- `productVariant` → `ProductVariant`, cascade on hard variant deletion;
- `wilayaRef` → `Wilaya`, restrict Wilaya deletion while referenced;
- `storeShippingProvider` → `StoreShippingProvider`, cascade on hard installation deletion.

Required Prisma inverse relations were added to:

- `Store.shippingPricingRules`;
- `Product.shippingPricingRules`;
- `ProductVariant.shippingPricingRules`;
- `Wilaya.shippingPricingRules`;
- `StoreShippingProvider.pricingRules`.

The cascade clauses define future parent-deletion behavior. They do not delete or rewrite any row when this migration is applied.

## 6. Indexes added

Only the planned resolution-path indexes were added:

- `spr_scope_enabled_idx` on tenant/store/enabled;
- `spr_scope_product_variant_idx` on tenant/store/product/productVariant;
- `spr_scope_wilaya_mode_idx` on tenant/store/Wilaya/delivery mode;
- `spr_scope_provider_idx` on tenant/store/store shipping provider.

Explicit short names keep every PostgreSQL identifier below the 63-byte limit. No unique constraint was added because nullable multidimensional uniqueness would be brittle and would not fully represent rule overlap.

Duplicate prevention remains a transactional service invariant at `SERIALIZABLE` isolation.

## 7. Legacy-row handling

- `storeId` and all ownership/geography/provider dimensions are nullable.
- No legacy row receives a store, product, variant, Wilaya, mode, or provider reference.
- No backfill, `UPDATE`, `DELETE`, or arbitrary ownership assignment exists.
- Legacy text fields `providerId`, `wilaya`, and `commune` remain unchanged.
- The new `currency` and `isFreeShipping` columns use safe DDL defaults of `DZD` and `false`.
- P1-4 runtime must ignore legacy pricing rules whose `storeId` is null until ownership is separately reviewed.

## 8. Ownership checks left to the service layer

The new foreign keys enforce referenced-record existence, but the current schema does not provide clean composite keys for all cross-model ownership invariants. P1-4 services must verify transactionally that:

- rule `tenantId` matches the selected store tenant;
- product belongs to the rule tenant and store;
- optional variant belongs to that exact product and tenant;
- store shipping provider belongs to that exact tenant and store;
- Wilaya input resolves through the Algeria Commerce Pack and the persisted Wilaya reference;
- canonical delivery mode and currency are allowed;
- amounts are non-negative;
- a zero resolved price is accepted only with explicit `isFreeShipping = true`;
- overlapping duplicate rules are rejected under serializable transaction isolation.

No unsafe composite foreign key was introduced.

## 9. Migration file

`packages/database/prisma/migrations/20260813103000_p1_4_shipping_pricing_rule_dimensions/migration.sql`

The SQL was prepared directly rather than running `prisma migrate dev --create-only`, because that command can connect to and modify development or shadow database state. No migrate, push, deploy, reset, seed, or database command was run.

## 10. Migration SQL summary

The migration contains exactly:

- one `CREATE TYPE` for `ShippingPricingDeliveryMode`;
- one additive `ALTER TABLE ... ADD COLUMN` statement adding six nullable dimensions and two defaulted columns;
- four `CREATE INDEX` statements;
- five `ADD CONSTRAINT ... FOREIGN KEY` statements.

Foreign keys are added only after all referenced columns and indexes are created.

## 11. Destructive-operation scan

Automated anchored scans found:

- `DROP TABLE`: 0
- `DROP COLUMN`: 0
- DML `UPDATE`: 0
- DML `DELETE`: 0
- `TRUNCATE`: 0
- `SET NOT NULL`: 0
- `ALTER COLUMN`: 0
- table/column rename: 0

There is no data backfill, data rewrite command, unsafe index replacement, or NOT-NULL conversion of a legacy column. The only NOT NULL additions are new `currency` and `isFreeShipping` columns with constant defaults.

The SQL includes referential `ON DELETE` clauses on new foreign keys. These are future relationship semantics, not migration-time delete operations.

## 12. Prisma validation and generation

- `npx.cmd prisma validate --schema packages/database/prisma/schema.prisma`: **PASS**
- Prisma Client generation with Prisma 6.19.3: **PASS**
- `git diff --check`: **PASS**

The normal generated-client location was temporarily locked by OneDrive. Generation was therefore verified using an isolated temporary output, which was removed immediately afterward. The normal schema generator configuration was restored; no temporary schema or generated artifact remains in the repository.

## 13. Database status

**NOT APPLIED**

- No local database connection was used.
- No remote or production database connection was used.
- No migration was applied.
- No database schema or row was modified.
- No backfill or seed was run.

## 14. Files changed

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20260813103000_p1_4_shipping_pricing_rule_dimensions/migration.sql`
- `docs/p1/P1-4A-SHIPPING-PRICING-PRISMA-REVIEW.md`

## 15. Final gate

The proposed change is additive, preserves legacy nullable ownership, introduces no brittle uniqueness constraint, contains no destructive or data-manipulation SQL, validates successfully, and has not touched any database.

**Final verdict: SAFE TO APPLY LOCALLY**
