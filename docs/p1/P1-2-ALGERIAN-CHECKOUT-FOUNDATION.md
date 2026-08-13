# AMOS P1-2 — Algerian Checkout Foundation

Date: 2026-08-13

## Verdict

**PASS**

## 1. Baseline

- Branch: `main`
- Baseline commit: `521376f15f52e1c7f50ba6d2bfb88a925618dbc7`
- P0: PASS — closed
- P1-1: PASS — Algeria Commerce Pack foundation pushed
- Working tree at start: clean

## 2. Existing order flow discovered

AMOS already had an authenticated `POST /checkout` endpoint, a Redis-backed idempotency cache, and a canonical `OrdersService.create` path. `OrdersService` delegates calculations to `PricingService`, checks inventory without reserving it, resolves or creates a tenant-scoped customer, writes the order graph transactionally, then preserves the existing audit and ephemeral order event behavior.

The existing models already provide the required foundation: tenant/store-scoped products, tenant-scoped product variants and customers, order items and address snapshots, global Wilaya references, legacy `HOME`/`OFFICE` delivery persistence, store shipping providers/rates, and DZD defaults. No new persistence was required.

Discovery also found that the old checkout DTO inherited the broad internal order DTO, the checkout did not normalize Algerian input, product pricing queries did not include store scope, and the shipping modifier skipped calculation whenever its initial value was zero.

## 3. Checkout architecture

P1-2 hardens the existing checkout module rather than adding a parallel public API. The checkout layer now:

1. accepts a narrow customer-facing Algeria checkout DTO;
2. verifies the explicit active store belongs to the authenticated tenant;
3. resolves Algeria Pack Wilaya codes/IDs to the persisted Wilaya row;
4. validates product and variant availability in the target tenant and store;
5. normalizes primary and secondary phones through the Algeria Commerce Pack;
6. normalizes HOME/STOP_DESK and translates only at the legacy order boundary;
7. constructs a narrow canonical order input without client prices or internal states;
8. delegates pricing, inventory checks, persistence, audit, and events to `OrdersService`.

Inventory, confirmation, fulfillment, shipment, COD, and return state machines remain outside checkout.

## 4. Files changed

- `apps/api/src/main.ts`
- `apps/api/src/modules/checkout/checkout.controller.ts`
- `apps/api/src/modules/checkout/checkout.module.ts`
- `apps/api/src/modules/checkout/checkout.service.ts`
- `apps/api/src/modules/checkout/checkout.service.spec.ts`
- `apps/api/src/modules/checkout/dto/checkout-request.dto.ts`
- `apps/api/src/modules/orders/dto/create-order.dto.ts`
- `apps/api/src/modules/orders/orders.service.ts`
- `apps/api/src/modules/pricing/modifiers/coupon.modifier.ts`
- `apps/api/src/modules/pricing/modifiers/shipping.modifier.ts`
- `apps/api/src/modules/pricing/modifiers/shipping.modifier.spec.ts`
- `apps/api/src/modules/pricing/pipeline/pricing-context.ts`
- `apps/api/src/modules/pricing/pricing.service.ts`
- `apps/api/src/modules/pricing/pricing.service.spec.ts`
- `docs/p1/P1-2-ALGERIAN-CHECKOUT-FOUNDATION.md`

## 5. Input model

The Algeria checkout DTO accepts only:

- explicit `storeId`;
- customer full name, phone, optional secondary phone, and optional email;
- Wilaya, typed commune value, address line, optional landmark and delivery notes;
- canonical `HOME` or `STOP_DESK`;
- server-supported shipping method ID;
- product ID, variant ID, and positive integer quantity lines;
- optional customer note.

The DTO does not expose customer IDs, prices, subtotal, shipping amount, total, discount, order status, confirmation, fulfillment, shipment, inventory, or COD state. Global whitelist validation rejects these additional client fields.

## 6. Phone behavior

Primary and optional secondary phones are normalized using `AlgeriaCommercePackService.normalizePhone`; no checkout-specific phone regular expression was introduced. Canonical E.164 values are passed to customer matching and persistence. Invalid numbers fail before canonical order creation.

Repeated new checkouts using any supported representation of the same number resolve to the same normalized phone. Existing legacy customer rows that were stored in non-normalized formats are not rewritten by this batch and may require a separately reviewed normalization remediation.

## 7. Wilaya and commune behavior

The Pack validates all Wilaya input and produces its stable numeric code. Checkout resolves that code to the existing persisted `Wilaya.id` required by the order address foreign key. Unknown Pack values or missing persisted rows fail closed.

No authoritative commune dataset or Commune model exists. P1-2 requires a non-empty typed commune value, trims it, and stores it in the existing optional `communeId` string field without claiming authoritative Wilaya-to-commune validation. No commune data was fabricated.

## 8. Delivery modes

The checkout vocabulary is exclusively:

- `HOME`
- `STOP_DESK`

`STOP_DESK` maps to legacy Prisma `OFFICE` only in the canonical order compatibility input. `OFFICE` is rejected at the checkout boundary. No courier-specific office or provider rule was added.

## 9. Pricing authority

Checkout line input contains no price. `PricingService` resolves the active variant price from Prisma using tenant, store, product, variant, and deletion scope. Positive quantities are checked before calculation and again at canonical order persistence. `OrdersService` snapshots the canonical server price; client price-like fields are not forwarded.

## 10. Shipping-price boundary

The existing `ShippingRateEngine` remains the server-side resolution boundary. Checkout requires a server-supported shipping method, and pricing passes tenant, store, Wilaya, subtotal, and legacy-compatible delivery type to the engine.

The zero-initialized shipping modifier defect was corrected so a configured method actually resolves a server amount. Existing server-side free-shipping coupon behavior is preserved with an explicit internal flag. The client cannot submit a shipping amount.

Full product/commune/courier pricing precedence remains deferred; P1-2 reuses the existing store/Wilaya delivery rates and server calculators.

## 11. Customer behavior

Canonical `OrdersService` retains customer ownership. It looks up customers by the tenant-scoped unique normalized primary phone, creates only when absent, and stores optional secondary phone/email only on creation. Existing customers are not silently overwritten.

The schema intentionally models customers tenant-wide rather than store-wide, so the same normalized customer may be reused across stores in one tenant. Cross-tenant matching is impossible through this checkout path.

## 12. Tenant/store isolation

- The target store must match `tenantId`, be active, and not be deleted.
- Product/variant availability checks include tenant and target store.
- Canonical pricing repeats tenant/store/product/variant scope.
- Canonical order product lookup repeats the target store constraint.
- Customer matching includes tenant ID.
- The request cannot provide tenant ID or customer ID.
- No first-store fallback exists.

## 13. API boundary

P1-2 reuses the existing authenticated, tenant-guarded `POST /checkout` endpoint. The controller now uses the canonical authenticated `userId` claim. `Idempotency-Key` was added to allowed CORS headers.

No anonymous storefront endpoint, authentication UI, or full checkout frontend was added. A future public storefront endpoint will require a separately designed trusted store-resolution and abuse-control boundary.

## 14. Idempotency status

The existing Redis key remains scoped by tenant, store, and caller-provided idempotency key. Matching successful requests replay the cached result; reuse with a different payload conflicts; failures are not cached.

Known limitation: the existing GET-create-SET sequence does not atomically claim concurrent identical requests. P1-2 adds no internal retry loop and preserves current behavior, but a small follow-up should add an atomic in-flight claim and completion protocol before anonymous/high-volume storefront exposure.

## 15. Tests

Targeted regression result:

- **8/8 suites passed**
- **91/91 tests passed**

Covered:

- valid Algeria checkout normalization;
- primary and secondary phone normalization/rejection;
- valid/invalid/missing persisted Wilaya handling;
- HOME and STOP_DESK behavior;
- rejection of checkout-domain OFFICE;
- positive and invalid quantities;
- canonical server variant pricing;
- client price/shipping/state field rejection and non-forwarding;
- tenant/store product isolation and unavailable variants;
- DZD Pack currency context;
- normalized customer inputs;
- server shipping resolution and free-shipping preservation;
- canonical order/inventory regression;
- Algeria Commerce Pack regression;
- operational-state regression;
- shipping manager and provider-registry regressions.

No dedicated customer or inventory suite exists in the inspected module directories; customer behavior is verified through checkout canonical-input assertions, and the existing order suite verifies the inventory creation path.

## 16. Production build

- `npm.cmd run build --workspace=@amos/api`: **PASS**

## 17. Prisma, migration, and database status

- Prisma schema changed: **NO**
- Migration created or applied: **NO**
- Database rows changed: **NO**
- Dependency changes: **NO**

## 18. Deferred work

- authoritative commune dataset and Wilaya-to-commune validation;
- atomic concurrent checkout idempotency claim;
- anonymous storefront/store-resolution and abuse controls;
- full product/Wilaya/commune/delivery/courier shipping-price precedence;
- courier Stop Desk office selection;
- checkout frontend and localization;
- safe normalization plan for legacy customer phones;
- payment gateway, confirmation center, courier creation, and COD settlement flows.

## 19. Remaining HIGH/CRITICAL issues

No new HIGH or CRITICAL issue was introduced. No remaining issue blocks this authenticated foundation.

The concurrent idempotency race and lack of an authoritative commune dataset are documented follow-ups before public high-volume storefront rollout; neither grants client pricing/state authority or crosses tenant/store boundaries in P1-2.

## 20. Final verdict

**PASS**

The checkout input is normalized before canonical order creation, Algeria Pack phone/Wilaya/delivery rules are reused, product and shipping prices remain server-authoritative, internal state fields are excluded, tenant/store product scope fails closed, and existing order/inventory/audit/event behavior remains canonical. Tests and production build pass with no Prisma or database changes.
