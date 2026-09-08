# Orders and checkout

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** Primary references are `research/ecomflow-audit/04-data-model.md`, `07-security-audit.md`, `18-security-batch-1-validation.md`, `source/ecomflow-core/src/Orders/`, `source/ecomflow-core/src/Checkout/`, and both theme `inc/theme-core-init.php` controllers. Unresolved behavior is explicitly marked `UNKNOWN`.

The effective COD form collects customer name and phone, wilaya, commune/baladia, address, delivery type, product, quantity, optional selected variants, and coupon. The hardened handler reads the published product and configured prices on the server, issues an opaque order capability, and returns a capability-bearing thank-you URL. Shipment creation later reads the persisted order and uses `_order_total` as the COD amount.

## T01 — Order aggregate and immutable commercial snapshots

- **Name:** Canonical order aggregate and price snapshots.
- **EcomFlow source:** `inc/theme-core-init.php`; `functions-core.php`; metadata inventory in `research/ecomflow-audit/04-data-model.md`.
- **Current behavior:** An `orders` CPT stores customer, line, shipping, coupon, total, status, assignment, and shipment data across many post-meta aliases.
- **Inputs:** Published product ID, quantity, selected variants, customer fields, wilaya/commune, delivery type, eligible offer/coupon.
- **Outputs:** Order ID, persisted line/cart data, price/shipping/discount snapshots, total, status, and thank-you capability.
- **Dependencies:** WordPress posts/meta, custom statuses, checkout AJAX, product metadata, location settings.
- **WordPress coupling:** Very high; identity, schema, transactions, and state are all post/meta conventions.
- **Security concerns:** Preserve object authorization, opaque public identity, server-side prices, bounded quantity, and idempotency. Avoid sequential public IDs.
- **Good parts:** Keeps commercial snapshots and the operational COD fields needed for fulfillment.
- **Known problems:** Alias drift, split status sources, weak transactional guarantees, and no durable event/outbox model.
- **Recommended AMOS design:** A typed `Order` aggregate with UUID/public token, line-item snapshots, customer/address value objects, totals, fulfillment state, versioning, and transactional writes.
- **Classification:** **REWRITE**.

## T02 — Public order capability boundary

- **Name:** Opaque capability for public order view and mutation.
- **EcomFlow source:** `source/ecomflow-core/src/Orders/class-public-capabilities.php`; compatibility helpers in both `functions-core.php` files; `inc/theme-core-init.php`; Security Batch 1 validation.
- **Current behavior:** Generates random tokens, stores only a scoped hash and expiry, and requires the capability for thank-you access and authorized public order/upsell actions.
- **Inputs:** Order or abandoned-order ID, operation scope, random token, expiry.
- **Outputs:** Capability-bearing URL or verified authorization decision.
- **Dependencies:** WordPress salts/hash helpers, post meta, rewrite routing, nonces for specific actions.
- **WordPress coupling:** Medium; the security pattern is portable but storage and URL hooks are WordPress-specific.
- **Security concerns:** Use constant-time comparison, strict scope, expiry, rotation after sensitive mutations, rate limits, and no token logging.
- **Good parts:** Replaces guessable sequential-ID possession and separates public access from administrator authentication.
- **Known problems:** Compatibility aliases and mixed AJAX handlers make complete coverage hard to reason about.
- **Recommended AMOS design:** Signed or hashed single-purpose capabilities backed by a server-side grant table and operation-level authorization policy.
- **Classification:** **ADAPT**.

## Required AMOS cross-references

- **COD:** Payment is cash-on-delivery; courier payload `cod_amount` comes from the persisted server total.
- **Phone and destination:** Normalize phone, wilaya, commune, and address once, while retaining the submitted display text and mapped provider values separately.
- **Delivery type:** Store canonical `HOME` or `STOP_DESK`, plus the provider desk ID only when desk delivery is selected.
- **Variants:** Store chosen option IDs/values and an immutable display snapshot; see `03-products-variants.md`.
- **Abandoned checkout:** Link conversion explicitly and idempotently; see `07-customers-abandoned.md`.
- **Thank-you:** Keep the capability-protected route and prevent purchase events from firing repeatedly.
- **Handler precedence:** `dz_ajax_order_handler` is the sole registered authenticated and public `submit_order` callback. `EcomFlow_Checkout_Handler` remains loadable for compatibility but no longer registers a parallel handler.
- **Status evidence:** new, confirmed, cancelled, returned, received, in-delivery, and delivered spellings occur in operational/reporting paths; a single canonical transition graph is **UNKNOWN** and must not be inferred.
- **Remaining evidence limits:** every historical meta alias and every legacy variant/cart edge case are **UNKNOWN**. AMOS migration must capture raw source evidence and quarantine ambiguous rows.

## R6 extracted controller/service boundary

The public AJAX names and request/response shapes remain in `source/ecomflow-theme/inc/theme-core-init.php`. Both theme editions load `source/ecomflow-core/src/Orders/class-public-capabilities.php` and `src/Checkout/class-attempt-service.php` through `inc/ecomflow-core-compat.php`. The old `dz_*` functions remain callable and delegate to the plugin, with their prior bodies retained only as a physical-plugin-absence fallback.

Observed order flow is: checkout token issuance → transient attempt → exclusive option claim → published-product and stock validation → server product/offer/coupon/shipping calculation → `orders` post plus meta snapshots → optional owned abandoned conversion → stock/sales effect → complete marker/result transient → capability-protected thank-you URL. WordPress writes are not transactional, so a crash between steps can leave a partial order or unreleased claim.

## T34 — Idempotent checkout-attempt state machine

- **Name:** Scoped checkout attempt, exclusive claim, and replay.
- **EcomFlow source:** `source/ecomflow-core/src/Checkout/class-attempt-service.php`; compatibility functions in both `functions-core.php` files; `dz_ajax_order_handler` in both `inc/theme-core-init.php` files.
- **Current EcomFlow behavior:** A 43-character random token is hashed for the `checkout_attempt` scope, issued in a transient, claimed with a non-autoloaded option, bound to `_dz_checkout_attempt_hash`, marked complete, and replayed from a result transient or matching completed order.
- **Inputs:** Checkout capability token, hash/expiry transient, claim option, order ID, optional cleared abandoned ID.
- **Outputs:** Prepared attempt, exclusive claim or `checkout_processing`, and the unchanged success payload with authorized redirect.
- **Business rules:** Public checkout is create-only; one logical attempt creates at most one completed order; replay returns the prior result; expiry and constant-time hash matching are mandatory.
- **Dependencies:** WordPress salts, transients, options, posts/meta, scheduled cleanup, public order capability service.
- **Persistence model:** `dz_checkout_attempt_*` and `dz_checkout_result_*` transients, `dz_checkout_claim_*` options, `_dz_checkout_attempt_hash`, `_dz_checkout_complete`, and capability meta.
- **WordPress coupling:** High in persistence; the state machine and idempotency key are portable.
- **Security concerns:** A WordPress nonce is request-origin protection and is not the order capability. Tokens must stay out of logs/referrers, claims need expiry, and replay must verify the derived order capability.
- **Reusable concept:** Issue/claim/complete/replay around a stable idempotency key.
- **Recommended AMOS architecture:** `CheckoutAttempt` row with unique idempotency hash and explicit `ISSUED`, `PROCESSING`, `COMPLETED`, `FAILED` states; create the order, snapshots, inventory reservation, and outbox event in one transaction.
- **Classification:** **ADAPT**.

## Recommended AMOS order flow

`CheckoutAttempt → Customer → Order → OrderItems → PricingSnapshot → ShippingSnapshot → InventoryReservation → Confirmation → Shipment → Delivery/Return`

Every command carries an idempotency key. The transaction commits order state, reservation, and an outbox event together; workers publish notifications and shipment commands from the outbox. Delivery and return events append fulfillment and stock movements rather than overwriting history.

## R7 runtime evidence

A disposable WordPress 6.8.3 web runtime on PHP 8.2.29 (with WP-CLI on PHP 8.2.33) proved create-only checkout, one order per attempt, replay to the same order, rejection of an arbitrary order ID, server-derived product and shipping prices, ignored manipulated totals, valid HOME and STOP_DESK quotes, coupon application, bounded quantities, stock rejection, capability-protected thank-you PII, and generic output for missing/wrong/cross-order tokens. A selected Size value was persisted in the order note. This establishes current behavior; it does not make WordPress multi-write persistence transactional.
