# Products and variants

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** This file derives from `research/ecomflow-audit/04-data-model.md`, `10-frontend-audit.md`, `source/ecomflow-theme/functions-core.php`, `inc/admin-product-editor.php`, `single-products.php`, and disposable product/checkout characterization. Insufficient evidence is marked `UNKNOWN`.

## T06 — Product metadata compatibility

- **Name:** Product catalog compatibility layer.
- **EcomFlow source:** `products` CPT; `functions-core.php`; product editor and templates; meta list in the data-model audit.
- **Current behavior:** Reads/writes product price, stock flags, media, offers, coupon, variants, and upsells through several legacy meta aliases.
- **Inputs:** Product title/content/status, category, prices, media IDs, inventory settings, offers, coupons, variants.
- **Outputs:** Published storefront product and checkout configuration.
- **Dependencies:** WordPress posts/meta/taxonomy, media library, custom templates, admin AJAX.
- **WordPress coupling:** Very high.
- **Security concerns:** Require product-level authorization, sanitized rich content, published-product checks, and server-side price selection.
- **Good parts:** Captures the minimum catalog and COD merchandising concepts used by the storefront.
- **Known problems:** Many aliases, implicit fallback order, serialized JSON, and presentation settings mixed with commerce state.
- **Recommended AMOS design:** Typed product, price, merchandising, and media records; isolate a read-only EcomFlow alias importer.
- **Classification:** **REWRITE**.

## T07 — Variant selection model

- **Name:** Product variant definition and validated selection.
- **EcomFlow source:** `_product_variations`, product form/JS, checkout validation helpers, and upsell variation validation in `functions-core.php`.
- **Current behavior:** Stores variant definitions as JSON-like meta and submits selected labels/values; hardened server logic checks requested values against configured choices.
- **Inputs:** Product variant groups, required flags, allowed values, customer selections.
- **Outputs:** Validated variant selection and display snapshot on the order.
- **Dependencies:** Product metadata, storefront form state, checkout and upsell handlers.
- **WordPress coupling:** High in storage; validation concept is portable.
- **Security concerns:** Reject unknown and missing required values, avoid trusting labels as stable IDs, and bind selections to the product version.
- **Good parts:** Treats selection validation as a server responsibility.
- **Known problems:** Labels serve as identity, schema/version is unclear, and inventory is not reliably variant-specific.
- **Recommended AMOS design:** Variant/option/value IDs, typed constraints, optional SKU-level inventory, and immutable order-line snapshots.
- **Classification:** **REWRITE**.

Evidence limits: variant-specific price effects, complete combination availability rules, and a single definitive legacy alias precedence are **UNKNOWN**. These are migration exceptions, not permission to invent behavior.

## R6 source-backed product map

- **Product identity:** WordPress `products` post ID and publication state are authoritative at checkout. Title/content/slug stay on the post; catalog data is spread across post meta.
- **Price source:** `_product_price` has precedence and `_price` is the fallback. A selected configured offer can replace quantity and bundle subtotal. Submitted browser prices do not participate.
- **Stock source:** `_manage_stock`, `_product_qty`, `_out_of_stock`, and `_low_stock_threshold`; stock remains product-level in the proven checkout path.
- **Variants/options:** `_product_variations` stores definitions, `_product_combinations` stores combination data, and submitted scalar selections are normalized into the order/cart snapshot. The upsell helper proves allowed-value and required-option validation; equivalent complete validation for every primary checkout variant path remains **UNKNOWN**.
- **Persisted variant shape:** `_product_variations` is a JSON array of attribute objects with `name`, `required`, and `options`; an option may carry `value`, `image_id`, `image_url`, and `color`. `_product_combinations` is a second JSON structure consumed by the storefront.
- **Images:** `_thumbnail_id` supplies the primary WordPress attachment; `_product_image_gallery` stores ordered gallery IDs; editor uploads include primary, gallery, variation, offer, and rich-content targets.
- **Offers/discounts:** `_product_offers`, `_dz_coupon_*`, `_product_upsell_offers`, and legacy upsell keys relate merchandising to checkout and post-order commands.
- **Selected checkout variant:** Cart snapshots retain normalized scalar variation names/values. Stable variant/value IDs and version binding were not found.

## T39 — Product variant and combination catalog model

- **Name:** Stable product/variant identity behind EcomFlow compatibility meta.
- **EcomFlow source:** `inc/admin-product-editor.php`, `functions-core.php`, `inc/theme-core-init.php`, `single-products.php`, `_product_variations`, `_product_combinations`, and `_order_cart_items`.
- **Current EcomFlow behavior:** A product post owns JSON-like variant definitions/combinations, storefront choices submit labels/values, and order/cart meta keeps a display-oriented selection snapshot.
- **Inputs:** Published product, option groups, required flags, values, combinations, selected values, price/stock/media relationships.
- **Outputs:** Validated selection where implemented and order-line display data.
- **Business rules:** Product must exist and be published; submitted option/value must be configured; required values must be present; product price and stock remain server reads.
- **Dependencies:** WordPress posts/meta, editor JavaScript, checkout/upsell validators, media attachments.
- **Persistence model:** Serialized JSON/meta rather than normalized variant rows.
- **WordPress coupling:** Very high.
- **Security concerns:** Labels are not durable IDs; stale selections, hidden combinations, price substitution, and variant-level oversell require explicit rejection.
- **Reusable concept:** Server validation plus immutable order-line selection snapshot.
- **Recommended AMOS architecture:** `Product → Variant → OptionValue` with stable IDs, versioned price/media assignments, and variant-scoped inventory items. Import labels as display text and flag ambiguous combinations for review.
- **Classification:** **REWRITE**.

R7 browser/runtime evidence proved that variant controls and the fixture image render and that a selected `Size: M`/`Size: L` value reaches the created order snapshot. It did not prove a variant price delta; that relationship remains **UNKNOWN**.
