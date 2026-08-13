# P1-4 — Shipping Pricing Engine Foundation

## 1. Baseline

- Branch: `main`
- Baseline commit: `b1f5fb082177aac88a2112e2e0c3eb610417ffec`
- P1-4A schema review: `SAFE TO APPLY LOCALLY`
- P1-4B local migration: `LOCAL MIGRATION APPLIED SAFELY`

## 2. Migration dependency

P1-4 depends on the additive migration:

`packages/database/prisma/migrations/20260813103000_p1_4_shipping_pricing_rule_dimensions/migration.sql`

It is applied only to `localhost:5432/amos_dev`, schema `public`. Prisma reports 14 migrations. No P1-4C schema change, migration, backfill, seed, `db push`, or manual database update was created or run.

## 3. Architecture

`ShippingRateEngine` remains the shared server-side boundary. It now delegates the new store-scoped path to `ShippingPricingEngine` while retaining the legacy `flat` and `wilaya` calculators for older internal callers.

The new engine accepts trusted tenant, store, item, Wilaya, commune, canonical delivery mode, optional store-provider, and currency context. It validates ownership, loads only enabled store-scoped `ShippingPricingRule` records, ranks eligible rules deterministically, resolves each cart line independently using Prisma Decimal arithmetic, and returns the maximum line amount.

The alternative of replacing legacy calculators was rejected because it would force unrelated paths onto unbackfilled rules. Database nullable multidimensional uniqueness was also rejected: it would be brittle under PostgreSQL NULL semantics. Configuration uses a normalized identity check inside a serializable transaction instead.

## 4. Files changed

P1-4C implementation and tests:

- `apps/api/src/modules/shipping/pricing/shipping-pricing.types.ts`
- `apps/api/src/modules/shipping/pricing/shipping-pricing.engine.ts`
- `apps/api/src/modules/shipping/pricing/shipping-pricing.engine.spec.ts`
- `apps/api/src/modules/shipping/pricing/shipping-pricing-rules.service.ts`
- `apps/api/src/modules/shipping/pricing/shipping-pricing-rules.service.spec.ts`
- `apps/api/src/modules/shipping/pricing/shipping-pricing-rules.controller.ts`
- `apps/api/src/modules/shipping/pricing/dto/shipping-pricing-rule.dto.ts`
- `apps/api/src/modules/shipping/shipping-rate.engine.ts`
- `apps/api/src/modules/shipping/shipping.module.ts`
- `apps/api/src/modules/pricing/pipeline/pricing-context.ts`
- `apps/api/src/modules/pricing/pricing.service.ts`
- `apps/api/src/modules/pricing/modifiers/shipping.modifier.ts`
- `apps/api/src/modules/pricing/modifiers/shipping.modifier.spec.ts`
- `apps/api/src/modules/checkout/dto/checkout-request.dto.ts`
- `apps/api/src/modules/checkout/checkout.service.ts`
- `apps/api/src/modules/checkout/checkout.service.spec.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/orders/orders.service.spec.ts`
- `docs/p1/P1-4-SHIPPING-PRICING-ENGINE-FOUNDATION.md`

The approved P1-4A schema, migration, and review report remain preserved unchanged by P1-4C.

## 5. Rule eligibility

The resolver requires:

- exact `tenantId` and explicit `storeId`;
- `storeId != null`, so legacy tenant-only rules are ignored;
- `enabled = true`;
- exact normalized currency;
- exact product/variant where configured;
- exact Wilaya/normalized commune where configured;
- exact canonical delivery mode where configured;
- either a generic provider dimension or the exact requested store-provider.

Rules using legacy-only provider, warehouse, Wilaya text, category, or weight conditions are not reinterpreted by the new resolver.

## 6. Deterministic precedence

Rules are sorted by this comparator, independent of database order:

1. variant-specific;
2. product-specific;
3. commune-specific;
4. Wilaya-specific;
5. delivery-mode-specific store rule;
6. store default.

Within the same specificity level:

1. provider-specific before generic;
2. exact delivery mode before mode-agnostic;
3. higher `priority` first;
4. ascending lexical rule ID.

## 7. Product and variant behavior

A variant rule requires `productId`, and ownership validation confirms the variant belongs to that product in the same tenant/store. Variant specificity wins over product specificity. Product rules apply only to matching products. Cross-store and cross-tenant references fail closed.

## 8. Multi-item strategy

Each cart line is resolved independently. Basket shipping is the maximum resolved line amount. Quantity and cart iteration order do not change the ranking or cause additive/double charging. Package splitting is deferred.

## 9. Free shipping

- `isFreeShipping = true` is the only rule-level zero-price intent.
- Configuration requires all pricing components to be zero for an explicit-free rule.
- A non-free zero-total rule fails closed.
- Negative components fail closed.
- One free line does not make a mixed cart free.
- The basket is explicitly free only when every resolved line is explicitly free.
- The existing validated `FREE_SHIPPING` coupon flag remains authoritative and skips shipping calculation, leaving final shipping at zero.

## 10. Provider behavior

`storeShippingProviderId` is optional and provider-neutral. When absent, only generic rules are eligible. When present, the provider must be active and belong to the same tenant/store; an exact provider rule outranks a generic rule at the same specificity. No provider network call or provider-specific pricing logic was added.

## 11. Currency and money behavior

Currency is normalized to an uppercase three-letter code and must match the selected rules. Algeria checkout supplies `DZD`. Pricing components use Prisma Decimal and are summed server-side. The pipeline converts only the final Decimal amount to its existing numeric pricing-context representation. Missing, zero-without-intent, negative, mismatched, and unsupported-strategy results fail closed.

## 12. Duplicate prevention

The normalized identity is tenant + store + product + variant + Wilaya + normalized commune + delivery mode + store-provider + currency. Create and update perform duplicate detection and persistence in a Prisma `SERIALIZABLE` transaction. Prisma serialization conflict `P2034` becomes a safe conflict response. Disabled configured rules still own their identity and are updated/re-enabled instead of duplicated.

## 13. Configuration API and service

The internal service supports create, update, enable/disable, list, and fetch. The minimal API is:

`/v1/stores/:storeId/shipping-pricing-rules`

It uses `AuthGuard`, `TenantGuard`, `PermissionGuard`, `StoreAccessGuard`, explicit store route scope, `shipping.read`/`shipping.manage`, and validated DTOs. Public responses are explicitly mapped rather than returning raw Prisma objects. New writes always include `storeId`; legacy NULL-store rules cannot be fetched or mutated through this boundary.

## 14. Checkout integration

P1-2 checkout now supplies only trusted product/variant IDs, quantities, persisted Wilaya ID, normalized commune, canonical `HOME`/`STOP_DESK`, optional store-provider ID, and server currency. It no longer accepts `shippingMethodId` as a client-selected authoritative path and never accepts shipping amount or pricing-rule ID.

`OrdersService` passes this context once to `PricingService`. `ShippingModifier` calls the store-scoped resolver, and the canonical order snapshots the resulting server amount. Existing server coupon handling remains in the same pricing pipeline. `STOP_DESK` is translated to legacy `OFFICE` only for order persistence, not pricing rules.

## 15. Legacy handling

Legacy `ShippingRate`, `flat`, and `wilaya` calculator paths remain available for older internal flows. The new checkout path does not use them and does not fall back to them. `ShippingPricingRule` rows with `storeId = null` remain untouched and ignored by P1-4 resolution/configuration.

## 16. Tenant/store security

- No first-store fallback exists.
- Store, product, variant, provider, and rule reads carry explicit tenant/store scope.
- Invalid Wilaya and unavailable provider references fail closed.
- Checkout cannot inject shipping amount, rule ID, arbitrary shipping method, tenant ID, or cross-store product/provider authority.
- No secrets, credentials, courier APIs, or PII logging were introduced.

## 17. Tests

Focused implementation run:

- 5 suites passed;
- 56 tests passed.

Requested regression run:

- 21 suites passed;
- 141 tests passed;
- coverage included shipping, pricing, checkout, Algeria Commerce Pack, and orders.

The tests cover default/mode/Wilaya/commune/product/variant/provider ranking, priority and stable ID ties, missing rates, max-line carts, iteration independence, explicit/mixed free shipping, coupon override behavior, zero/negative/currency/Wilaya failures, tenant/store/product/variant/provider isolation, serializable duplicate prevention, configuration lifecycle, legacy-row exclusion, checkout tamper resistance, and canonical order propagation.

## 18. Production build

`npm.cmd run build --workspace=@amos/api`: PASS.

## 19. Prisma and database status

- Prisma Client regenerated from the approved schema: PASS.
- Prisma validation: PASS.
- Local migration count: 14.
- Approved P1-4A migration applied locally: YES.
- Additional migrations created: NO.
- Backfill/manual row updates: NO.

## 20. Deferred work

- full pricing administration UI;
- bulk import/export;
- authoritative commune dataset and commune foreign key;
- package splitting and multi-package pricing;
- weight/volumetric/custom strategy implementation in the new resolver;
- courier API calls and provider credentials;
- legacy NULL-store rule ownership review/backfill;
- database-enforced normalized multidimensional identity if a future schema design can do so safely.

## 21. Remaining HIGH/CRITICAL issues

No new HIGH or CRITICAL issue was found in the P1-4 scope. Legacy NULL-store pricing rows remain deliberately unowned and unusable by the new resolver pending separate review.

## 22. Final verdict

**PASS**
