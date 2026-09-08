# Pricing, discounts, and totals

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE; variant price effects remain UNKNOWN.** Sources: both `inc/theme-core-init.php` controllers, `source/ecomflow-core/src/Checkout/class-pricing-service.php`, `src/Shipping/class-shipping-rates.php`, `functions-core.php`, `assets/js/product.js`, and disposable pricing fixtures.

The authoritative checkout sequence is: load a published product; derive the active unit/offer price; require an integer quantity from 1 through 100; validate selected variations; compute product subtotal; validate coupon against product configuration; request server shipping from the selected internal location and exact public mode `home` or `desk`; apply eligible product/offer free shipping; then persist product subtotal, shipping, discount, and final total. Browser calculations are display-only. Courier/provider rate APIs are operational references and do not currently determine the public checkout total. Commune and selected provider also do not affect the current checkout quote.

## T03 — Server-authoritative checkout calculation

- **Name:** Server-authoritative checkout calculation.
- **EcomFlow source:** `inc/theme-core-init.php`; `source/ecomflow-core/src/Checkout/class-pricing-service.php`; `src/Shipping/class-shipping-rates.php`; compatibility wrapper in `functions-core.php`.
- **Current behavior:** Reprices product, quantity, discount, and shipping from server state and ignores browser price fields for persisted totals.
- **Inputs:** Published product ID, bounded quantity, selected offer/variants, coupon code, internal wilaya selection, exact `home`/`desk` mode.
- **Outputs:** Product subtotal, discount, shipping charge, free-shipping decision, and final order total.
- **Dependencies:** Product metadata, location dataset/override, coupon and offer metadata, Security Batch 1 boundary.
- **WordPress coupling:** High in retrieval/persistence; the calculation policy itself is portable.
- **Security concerns:** Decimal handling, currency consistency, overflow, stale prices, replay/idempotency, and rejecting inactive products/locations.
- **Good parts:** The server owns every monetary input and validates location before applying free shipping.
- **Known problems:** Money uses floats, rules are stored as loose meta, and multiple UI calculations can drift from the server display.
- **Recommended AMOS design:** A pure decimal-money pricing service returning a signed/versioned quote snapshot with explicit rule traces.
- **Classification:** **ADAPT**.

## T04 — Coupon and offer rules

- **Name:** Product-scoped offers, coupons, and free-shipping rules.
- **EcomFlow source:** `inc/theme-core-init.php`; product settings in `functions-core.php`; product JS for preview only.
- **Current behavior:** Product meta controls offers, fixed/percentage coupon amount, and free-shipping scope; the handler revalidates eligibility and caps discount at the product subtotal.
- **Inputs:** Product, quantity, configured offer, coupon code/type/amount, free-shipping flag and mode scope.
- **Outputs:** Effective unit price, discount amount, offer note, and shipping waiver decision.
- **Dependencies:** Product metadata aliases and checkout calculation order.
- **WordPress coupling:** High; rules are unversioned serialized/meta values.
- **Security concerns:** Case normalization, negative/oversized discounts, rule changes during checkout, and leaking coupon validity through unlimited probing.
- **Good parts:** Coupon validation is repeated on submit and free shipping can be scoped to a delivery mode.
- **Known problems:** Rule representation is weakly typed; historical interpretation depends on mutable product metadata.
- **Recommended AMOS design:** Versioned promotion rules with explicit eligibility predicates and immutable applications attached to the order.
- **Classification:** **REWRITE**.

## T05 — Upsell eligibility and lock

- **Name:** Post-order upsell eligibility, variation validation, and short lock.
- **EcomFlow source:** `functions-core.php` helpers `dz_order_is_upsell_eligible`, `dz_resolve_order_upsell_offer`, `dz_validate_upsell_variations`, and `dz_acquire_upsell_lock`.
- **Current behavior:** Resolves configured offers from the original product, validates current published upsell products/variants, derives the price on the server, and locks concurrent acceptance.
- **Inputs:** Capability-authorized order, requested upsell product, selected variation values.
- **Outputs:** Eligible offer snapshot or explicit error; on acceptance, updated order lines/total and processed markers.
- **Dependencies:** Order capability, product/offer metadata, WordPress options for transient lock state.
- **WordPress coupling:** Medium to high; decision flow is reusable, persistence and lock are WordPress-specific.
- **Security concerns:** Single acceptance, lock expiry, price snapshot, product publication, capability scope, and atomic total update.
- **Good parts:** Does not accept the browser’s upsell price and rejects unconfigured products/variations.
- **Known problems:** Option-based lock is not a durable transaction and order mutation still spans loose meta writes.
- **Recommended AMOS design:** Idempotent `AcceptUpsell` command with a unique operation key and one transaction over line items, inventory, and totals.
- **Classification:** **ADAPT**.

## Formula and override notes

`final total = product/line subtotal − validated discount + authoritative checkout shipping`.

- Product quantity affects the product subtotal; current checkout location pricing is flat by delivery mode.
- Free shipping comes from eligible product/offer configuration after the destination/mode quote validates.
- Admin order entry may manually override shipping as an operator action. Automatic abandoned-order conversion and shipping suggestions use the canonical quote.
- Provider fee endpoints and Yalidine’s fee calculator are separate operational tools. They are not the checkout source of truth.

## T38 — Pricing snapshot calculation chain

- **Name:** Server-derived checkout total and immutable pricing evidence.
- **EcomFlow source:** `source/ecomflow-theme/inc/theme-core-init.php` in both editions; `source/ecomflow-core/src/Checkout/class-pricing-service.php`; `src/Shipping/class-shipping-rates.php`; product/offer/coupon meta.
- **Current EcomFlow behavior:** The controller reads `_product_price` then `_price`, bounds quantity to 1–100, optionally replaces quantity/subtotal from a configured product offer, rebuilds cart lines from published products, obtains a server shipping quote, applies a matching fixed or percentage coupon to the product subtotal, and floors the final total at zero. Upsell is authorized and added later through a separate flow.
- **Inputs:** Product IDs, selected offer ID, selected variants, quantities, stored product prices, stored coupon rule, wilaya, delivery type, free-shipping scope, later eligible upsell.
- **Outputs:** Unit/line subtotal, shipping cost, coupon discount, total, cart snapshot, and later upsell-adjusted order total.
- **Business rules:** Browser prices are ignored; shipping is server-authoritative; fixed/percent coupons apply only after case-insensitive code match; offer price/quantity must be positive and quantity at most 100; total cannot be negative; provider fee tools do not define checkout shipping.
- **Dependencies:** Published product/meta state, shipping locations, offer/coupon JSON, checkout handler, upsell eligibility.
- **Persistence model:** `_product_price`, `_price`, `_product_offers`, `_dz_coupon_*`, `_shipping_cost`, `_coupon_discount`, `_order_total`, and `_order_cart_items`.
- **WordPress coupling:** High. Rules and prices are mutable meta without a versioned quote.
- **Security concerns:** Recalculate all money on the server, bind rules to product/store, cap quantities/discounts, prevent probing abuse, and retain the exact rule version used.
- **Reusable concept:** Deterministic pricing pipeline and order-time snapshot.
- **Recommended AMOS architecture:** Decimal `Money` values and a versioned `PricingQuote` containing line prices, offer application, coupon application, shipping quote, tax if introduced, upsell lines, currency, rule IDs, and expiry.
- **Classification:** **REWRITE**.

The complete known chain is `product price + configured variant effects × quantity − validated discount/coupon + authoritative shipping + authorized upsell = final total`. The source clearly shows product/offer quantity, coupon, shipping, and later upsell effects. A distinct variant price delta precedence was not proven in this pass and remains **UNKNOWN**; AMOS must reject or explicitly model it rather than infer it from submitted labels.
