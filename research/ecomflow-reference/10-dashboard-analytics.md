# Dashboard and analytics

**Review state: FINAL R7 SOURCE AND RUNTIME REVIEW COMPLETE.** Sources: `inc/admin-dashboard/home.php`, modular dashboard files, `inc/traffic-tracker.php`, and authenticated disposable dashboard routes.

## T20 — Defined analytics contracts

- **Name:** KPI definitions with explicit formula, scope, and caveats.
- **EcomFlow source:** dashboard home queries, order/product meta, and visitor traffic table.
- **Current behavior:** Calculates traffic, order status totals, received revenue, and product status/revenue summaries for a selected date interval; short-lived caches vary between current and historical periods.
- **Inputs:** WordPress current/site time, date preset/custom bounds, non-trash order posts/meta, visitor sessions/source rows.
- **Outputs:** dashboard totals, status breakdowns, product table, source chart.
- **Dependencies:** WordPress posts/meta, `$wpdb`, a custom traffic table, cookies, admin dashboard.
- **WordPress coupling:** Very high.
- **Security:** Metrics need tenant and role scope; raw visitor/contact data needs retention and access controls; aggregate caches must not cross tenants.
- **Strengths:** Business-facing status and received-revenue intent is explicit enough to preserve as a contract.
- **Problems:** Status aliases, floating meta sums, fallback semantic drift, inclusive rolling ranges, and no explicit agent filter make numbers easy to misinterpret.
- **AMOS recommendation:** versioned `MetricDefinition` contracts backed by canonical events/read models, decimal arithmetic, tenant/timezone dimensions, query tests, and dashboard provenance/tooltips.
- **Classification:** **ADAPT**.

## Source-backed KPI contracts

| Metric | Data source and formula | Time range / filters / tenant scope | Limitations |
|---|---|---|---|
| Visits | `COUNT(DISTINCT session_id)` in the prefixed visitor table | WP site timezone; chosen created-at interval; current site via table prefix | Cookie session is 12 hours; bot list is heuristic; no logged-user identity |
| Traffic source | Row count grouped by `source` | UTM wins, then categorized referrer; same interval/site table | If no source rows exist, dashboard substitutes order count and `_order_source`, changing meaning |
| Total orders | count `orders` posts | `post_date` within interval; exclude trash/auto-draft; current WP site | Includes all statuses; agent visibility not applied |
| Status counts | group orders by `_order_status`; missing means `new` | exact status values in interval/current site | Alias/transition reconciliation is incomplete |
| Received revenue | sum `_order_total` where status exactly `received` | interval/current site | Float/meta casts, discounts/refunds/tax semantics not separately modeled |
| Product confirmed | group order product and count confirmed, received, in_delivery, delivered | interval/current site | Bucket name differs from included lifecycle states |
| Product received revenue | count/sum product rows where status exactly `received` | interval/current site | Multi-line attribution and returns/refunds are not canonical |
| Product cancelled/returned | exact status counts | interval/current site | No financial reversal contract |

Today/yesterday use site-day boundaries. The source constructs rolling `-7 days` through now and `-30 days` through now inclusively, yielding eight and thirty-one calendar dates. Custom dates use 00:00:00 through 23:59:59. Today caches for 10 seconds; historical results for 300 seconds. The traffic table is created with `dbDelta` on `admin_init`, an avoidable runtime schema side effect. R7 loaded every modular dashboard route and confirmed the client config without fatal errors, but did not certify business accuracy against a production dataset.
