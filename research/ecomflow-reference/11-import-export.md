# Import and export

**Review state: FINAL R7 SOURCE REVIEW COMPLETE.** The only confirmed general catalog importer is `inc/wc-importer.php`. Repository reference search found no general EcomFlow exporter; exporter behavior is therefore **UNKNOWN**, not assumed absent.

## T21 — WooCommerce compatibility importer

- **Name:** Bounded source-to-target catalog mapping job.
- **EcomFlow source:** `inc/wc-importer.php` and product-meta consumers.
- **Current behavior:** An authenticated `manage_options` AJAX job with nonce imports published WooCommerce products in batches of 20, optionally skipping a title match, and returns batch counts.
- **Inputs:** WooCommerce product posts/meta, category terms, attachment IDs, offset, skip-duplicate flag.
- **Outputs:** EcomFlow `products` posts/meta and progress counts.
- **Dependencies:** WordPress/WooCommerce posts, terms, media library, admin AJAX.
- **WordPress coupling:** Complete.
- **Security:** Require explicit capability and nonce for every count/import action, validate source ownership, cap batches, and never fetch untrusted media without SSRF controls.
- **Strengths:** Incremental batching, preservation of source ID, and explicit field mapping are useful migration ideas.
- **Problems:** Title-based dedupe is unstable; there are no transactions, preview, per-row structured errors, rollback, normalized variants, or stable re-import updates. The count action lacks its own explicit capability check. Attachment IDs are reused rather than copied/owned.
- **AMOS recommendation:** staged import with immutable source key, schema validation, preview/diff, explicit mapping, idempotent upsert, error rows, media transfer policy, checkpointing, reconciliation report, and rollback/compensation plan.
- **Classification:** **ADAPT**.

## Proven mapping

| WooCommerce source | EcomFlow target / behavior |
|---|---|
| title/content/excerpt/status | new published `products` post |
| `_regular_price`, fallback `_price` | `_product_price` |
| `_sale_price` | `_product_sale_price` |
| `_sku` | `_product_sku` |
| `_stock` | `_product_stock` (does not match canonical `_product_qty`) |
| source product ID | `_wc_original_id` |
| sales | reset `_product_sales_count` to zero |
| featured/gallery attachment IDs | reused as EcomFlow attachment/gallery references |
| `product_cat` terms | category slugs copied |

Variants/combinations, variant prices/stock, orders, customers, coupons, shipping configuration, stock-management/out flags, attachment copying, and durable update-in-place behavior are not imported by this path. No order importer was proven. General CSV/XML/manual/data-keeper import/export and round-trip guarantees remain **UNKNOWN** unless separately evidenced during AMOS migration discovery.
