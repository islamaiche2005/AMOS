# Inventory

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** Sources: `research/ecomflow-audit/04-data-model.md`, `07-security-audit.md`, `source/ecomflow-theme/inc/admin-dashboard-ajax-inventory.php`, product metadata, checkout order creation, and disposable inventory characterization.

## T08 — Inventory adjustment model

- **Name:** Inventory adjustment ledger.
- **EcomFlow source:** `_product_qty`, `_manage_stock`, `_out_of_stock`, `_low_stock_threshold`, inventory admin AJAX, and checkout stock changes.
- **Current behavior:** Product meta holds current stock and flags; admin and checkout paths mutate values directly.
- **Inputs:** Product or future variant ID, quantity delta, reason, actor/order, expected version.
- **Outputs:** New on-hand quantity, availability state, and auditable adjustment.
- **Dependencies:** Product catalog, order placement/cancellation, admin authorization.
- **WordPress coupling:** Current implementation is entirely post-meta based.
- **Security concerns:** Lost updates, overselling, negative stock, broad `edit_posts` checks, retries, and double decrement.
- **Good parts:** Exposes practical stock-management flags and storefront availability behavior.
- **Known problems:** No atomic compare-and-set, ledger, reservation, variant-level invariant, or idempotency key.
- **Recommended AMOS design:** Transactional inventory ledger plus reservations; unique adjustment key per order operation and optimistic version checks.
- **Classification:** **REWRITE**.

Do not migrate a mutable stock number without importing its business history or recording a reconciliation opening balance. Source review established checkout decrement and manual absolute update; a canonical automatic cancellation release/return restock path is **UNKNOWN**.

## R6 observed behavior

`source/ecomflow-core/src/Inventory/class-inventory-service.php` now centralizes the reusable snapshot, availability check, admin quantity write, and current order-sale effect. Both theme editions keep the existing AJAX/check-out functions and meta keys. The admin update writes `_product_qty` and synchronizes `_out_of_stock` to `yes` at zero or below and `no` above zero. Checkout rejects an explicit out-of-stock flag, then rejects requested quantity above `_product_qty` only when `_manage_stock` is `yes`. A successful order increments `_product_sales_count`; when stock management is enabled it subtracts the ordered quantity, floors at zero, and sets out-of-stock at zero.

This preserves behavior but does not make the read/check/write sequence atomic. The cart path validates all lines, while the observed final sale effect still targets the controller's primary product/quantity. Complete multi-line decrement plus automatic cancellation release and return/restock behavior are **UNKNOWN**. WooCommerce import writes `_product_stock`, which does not match the canonical `_product_qty`; that mismatch requires migration reconciliation.

## T35 — Inventory availability compatibility service

- **Name:** Product-level stock snapshot, validation, and compatibility persistence.
- **EcomFlow source:** `source/ecomflow-core/src/Inventory/class-inventory-service.php`; both `inc/theme-core-init.php` and `inc/admin-dashboard-ajax-inventory.php` wrappers.
- **Current EcomFlow behavior:** Reads manage/quantity/threshold/out flags, rejects unavailable checkout quantities, lets an authorized admin set quantity, and records the existing sales/decrement effect.
- **Inputs:** Product ID, requested quantity or new absolute quantity, current four stock meta values, current sales count.
- **Outputs:** Snapshot or explicit `out_of_stock`/`insufficient_stock` error; updated quantity/out flag/sales count.
- **Business rules:** Explicit out-of-stock wins; quantity is enforced only under manage-stock; checkout quantity is bounded elsewhere; decrement floors at zero; admin quantity at or below zero marks out-of-stock.
- **Dependencies:** WordPress product post/meta and theme controllers.
- **Persistence model:** `_manage_stock`, `_product_qty`, `_out_of_stock`, `_low_stock_threshold`, `_product_sales_count`.
- **WordPress coupling:** High; the extracted service deliberately wraps current meta with no new schema.
- **Security concerns:** Object-level admin authorization remains in the controller; concurrent check/decrement can oversell; retry can double-apply a sale without a movement key.
- **Reusable concept:** Explicit availability decision and consistent state projection.
- **Recommended AMOS architecture:** Product/variant inventory items with atomic reservations and an append-only movement ledger.
- **Classification:** **REWRITE**.

## Recommended AMOS inventory model

`Product → Variant → InventoryItem → StockMovement`

Movement types: `INITIAL`, `RESERVATION`, `RELEASE`, `SALE`, `RETURN`, `RESTOCK`, `ADJUSTMENT`. Each movement needs tenant, inventory item, signed quantity, reason, actor/source, idempotency key, timestamp, and resulting version. Availability is a projection of on-hand minus active reservations; order confirmation converts a reservation to sale in the same transaction/outbox boundary.

## R7 runtime evidence

The fixture began with stock 10. Orders of 2, 1, and 1 reduced stock to 6 and increased sales to 4. Invalid, excessive, and insufficient quantities created no negative stock. Authenticated inventory updates to 2, 0, and 6 projected low-stock/out-of-stock flags as expected. The physical-plugin-absence compatibility path could still read stock. Concurrent checkout was not load-tested; the non-atomic read/check/write race remains a high-priority AMOS rewrite requirement.
