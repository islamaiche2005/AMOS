# Customers and abandoned checkout

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** Sources: `inc/theme-core-init.php`, `functions-core.php`, `inc/admin-dashboard/abandoned.php`, `inc/admin-dashboard-ajax-delete.php`, Security Batch 1 findings, and disposable capture/conversion tests.

## T16 — Abandoned-checkout linkage

- **Name:** Capability-protected abandoned-checkout capture and conversion link.
- **EcomFlow source:** `abandoned_orders` CPT, `dz_issue_abandoned_capability`, checkout attempt helpers, dashboard conversion/delete handlers.
- **Current behavior:** Captures partial customer/product/quantity fields, assigns an opaque abandoned-record capability, and can convert an abandoned record to an order while recording the source/cleared relationship.
- **Inputs:** Partial customer name/phone, product/cart selection, quantity, destination fields, checkout attempt identity.
- **Outputs:** Abandoned record, read/assignment state, conversion target order, and idempotent cleared-source marker.
- **Dependencies:** WordPress posts/meta, cron cleanup, agent assignment, checkout capability and canonical quote.
- **WordPress coupling:** Very high.
- **Security concerns:** Treat phone and address as PII; require scoped capability or object-level staff access; bound retention; prevent arbitrary conversion/deletion and duplicate conversion.
- **Good parts:** Preserves recovery context and explicit conversion lineage rather than silently creating an unrelated order.
- **Known problems:** Customer identity is primarily phone-based, lifecycle/status aliases are loose, and complete retention/consent rules were not established.
- **Recommended AMOS design:** `CheckoutAttempt` with random public ID, consent/retention fields, normalized contact point, immutable captured cart, one-to-one conversion link, and idempotent conversion command.
- **Classification:** **REWRITE**.

The captured path, five-minute notification reschedule, capability renewal, conversion cleanup, and phone normalization are established. Exhaustive historical assignment/blocking aliases and whether repeated phones identify one person remain **UNKNOWN**. AMOS must not merge people from phone equality alone.

## R6 extracted responsibilities

`source/ecomflow-core/src/Abandoned/class-abandoned-service.php` owns issuance/verification/renewal of abandoned capabilities and the verified conversion side effects. `src/Customers/class-customer-service.php` owns Algerian phone normalization, a neutral contact shape, and the existing recent-order phone lookup. The theme retains rate limiting, AJAX response emission, CPT creation/update, notification scheduling, sheets/Telegram integrations, agent assignment, and presentation.

The active capture path accepts partial name/phone plus wilaya, baladia, delivery type, and a published product. An existing record ID is mutable only after capability verification. New records receive a capability; an update extends its expiry. Notification is rescheduled for five minutes after the last capture. A checkout conversion verifies ownership before and inside the plugin command, stores `_converted_to_order_id`, trashes the abandoned record, clears its notification event, and stores `_dz_cleared_abandoned_id` on the order.

## T36 — Abandoned ownership and conversion command

- **Name:** Capability-bound abandoned lifecycle and conversion lineage.
- **EcomFlow source:** `source/ecomflow-core/src/Abandoned/class-abandoned-service.php`; `dz_handle_abandoned_order` and `dz_ajax_order_handler` in both theme editions.
- **Current EcomFlow behavior:** Issues a scoped random grant for new records, verifies hash/type/expiry before update, renews owned records, and converts only with a valid grant while preserving cross-record lineage and cancelling delayed notification.
- **Inputs:** Abandoned post ID, 43-character capability, order ID, expiry, partial contact/product data.
- **Outputs:** Ownership decision, renewed expiry, or converted/trash state with bidirectional lineage metadata.
- **Business rules:** Arbitrary IDs confer no authority; record type must be `abandoned_orders`; ownership expires; conversion must not leave the recovery notification scheduled; the source ID is returned only with its new capability.
- **Dependencies:** Public capability service, posts/meta, WP-Cron, theme AJAX controller.
- **Persistence model:** `_dz_abandoned_capability_hash`, `_dz_abandoned_capability_expires`, `_converted_to_order_id`, `_dz_cleared_abandoned_id`, `_ab_*` meta.
- **WordPress coupling:** High in storage and scheduling; the command/state rules are portable.
- **Security concerns:** PII minimization, retention, grant leakage, replay, cross-tenant ownership, duplicate conversion, and authorization of staff-side operations.
- **Reusable concept:** Scoped ownership grant plus idempotent conversion lineage.
- **Recommended AMOS architecture:** Tenant-scoped `CheckoutAttempt` with opaque public ID/grant, explicit lifecycle, `converted_order_id` unique constraint, retention deadline, and transactional `ConvertAttempt` command/outbox.
- **Classification:** **ADAPT**.

## R7 runtime evidence

A new partial checkout received a 43-character capability. A wrong token could not update it; the owning token renewed the same record. Conversion created one order, linked both records, trashed the abandoned record, and removed its notification schedule. Cross-session/wrong-token access was denied. Fixture phone normalization converted `0550 00 00 01` to `213550000001` while retaining the display evidence separately.

## T37 — Customer contact normalization

- **Name:** Contact normalization and conservative duplicate lookup.
- **EcomFlow source:** `source/ecomflow-core/src/Customers/class-customer-service.php`; order/abandoned fields in `inc/theme-core-init.php`; `dz_normalize_algerian_phone` compatibility wrapper.
- **Current EcomFlow behavior:** Removes non-digits for canonical Algerian phone form, maps local 10-digit `0...` and mobile 9-digit `5/6/7...` forms to `213...`, sanitizes name/wilaya/commune/address in a reusable contact shape, and can find one recent order by the stored submitted phone.
- **Inputs:** Name, phone, wilaya, commune/baladia, address; lookup time window.
- **Outputs:** Sanitized contact shape, canonical phone where callers choose it, or recent matching order IDs.
- **Business rules:** Unknown phone shapes are retained as digits; empty phone does not match; current checkout storage format is deliberately unchanged; a repeated phone is not proven to be a unique person.
- **Dependencies:** WordPress sanitizers, orders/meta query for compatibility lookup.
- **Persistence model:** `_customer_*`, `_order_phone`, `_ab_phone`, plus location/address aliases.
- **WordPress coupling:** Low for normalization and high for lookup/storage.
- **Security concerns:** Phone/address are PII; tenant scope, encryption, consent/purpose, retention, and access audit are required. Avoid automatic person merges from phone alone.
- **Reusable concept:** Separate normalized match value from submitted display/contact evidence.
- **Recommended AMOS architecture:** `Customer` and versioned `ContactPoint` records; normalized E.164-like value plus raw display value, verification state, tenant scope, and explicit merge workflow.
- **Classification:** **ADAPT**.
