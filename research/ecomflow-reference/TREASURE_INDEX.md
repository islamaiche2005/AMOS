# EcomFlow → AMOS treasure index

This is the final R7 canonical index. Classification describes reuse treatment; `UNKNOWN` facts inside a record identify evidence limits and do not make the treasure unclassified.

| ID | Domain | Name | Source | Classification | AMOS destination | Priority |
|---|---|---|---|---|---|---|
| T01 | Orders | Order aggregate and snapshots | `theme-core-init.php`; order meta | REWRITE | Orders domain | P0 |
| T02 | Orders/security | Public order capability | Core public capabilities | ADAPT | Authorization/grants | P0 |
| T03 | Pricing | Server-authoritative checkout calculation | checkout/pricing services | ADAPT | Pricing engine | P0 |
| T04 | Pricing | Coupon and offer rules | product/checkout meta rules | REWRITE | Promotions | P1 |
| T05 | Orders/pricing | Upsell eligibility and lock | upsell helpers | ADAPT | Order commands | P1 |
| T06 | Products | Product metadata compatibility | product CPT/meta/editor | REWRITE | Catalog + importer | P1 |
| T07 | Products | Variant selection model | variations/combinations | REWRITE | Catalog variants | P1 |
| T08 | Inventory | Inventory adjustment model | stock meta/admin/checkout | REWRITE | Inventory ledger | P0 |
| T09 | Shipping | Explicit provider manifest | `provider-manifest.php` | ADAPT | Connector registry | P1 |
| T10 | Shipping | Provider capability contract | shipping registry/contracts | ADAPT | Courier interfaces | P1 |
| T11 | Shipping | Neutral shipment request/service | Core Shipping | ADAPT | Fulfillment service | P1 |
| T12 | Integrations | Shipping HTTP/error boundary | HTTP/error/label classes | ADAPT | Secure HTTP platform | P0 |
| T13 | Shipping/pricing | Checkout shipping quote | shipping rates/checkout | ADAPT | Quote service | P0 |
| T14 | Locations | Location normalization | location/shipping helpers | ADAPT | Location service | P0 |
| T15 | Locations | Algeria location dataset | country/provider data | REWRITE | Versioned geo data | P1 |
| T16 | Customers | Abandoned-checkout linkage | abandoned CPT/meta | REWRITE | Checkout attempts | P1 |
| T17 | Media | Product media relationships | attachments/gallery | REWRITE | ProductMedia | P2 |
| T18 | Performance/media | Image optimization/lazy intent | optimizer/lazy image code | ADAPT | Media delivery | P2 |
| T19 | Marketing | Marketing event model | pixel/CAPI/thank-you code | REWRITE | Event ledger | P1 |
| T20 | Analytics | Dashboard metric definitions | dashboard/traffic queries | ADAPT | Analytics contracts | P2 |
| T21 | Import | Import compatibility adapter | `wc-importer.php` | ADAPT | Import platform | P2 |
| T22 | AI | AI provider boundary | `ai-api.php`; generators | REWRITE | AI connectors | P2 |
| T23 | Performance | Asset/cache policy | assets/cache/optimizer | ADAPT | Web delivery | P2 |
| T24 | I18n | Translation-key catalog | ar/fr/en catalogs | ADAPT | Localization | P2 |
| T25 | Data model | Status/meta alias sprawl | CPT/meta aliases | DO NOT USE | Canonical schemas | P0 |
| T26 | Shipping/testing | Mocked validation as vendor proof | legacy mock claims | DO NOT USE | Provider certification | P1 |
| T27 | Checkout/security | Client-supplied prices | historical request fields | DO NOT USE | Pricing engine | P0 |
| T28 | Integrations/security | Credentials in URLs/weak TLS | legacy HTTP paths | DO NOT USE | Secure HTTP/secrets | P0 |
| T29 | Authorization | Broad capabilities without object checks | admin AJAX | DO NOT USE | Policy engine | P0 |
| T30 | Shipping | Runtime provider source discovery | former engine discovery | DO NOT USE | Connector registry | P1 |
| T31 | Integrations/security | Raw provider-error propagation | legacy provider builders | DO NOT USE | Error/telemetry boundary | P0 |
| T32 | Architecture | Theme-owned domain lifecycle | theme hooks/core file | DO NOT USE | Application core | P0 |
| T33 | Architecture | Core application ownership boundary | Core plugin bootstrap | ADAPT | Composition root | P0 |
| T34 | Checkout | Idempotent checkout attempt | Core attempt service | ADAPT | Checkout workflow | P0 |
| T35 | Inventory | Availability compatibility service | Core inventory service | REWRITE | Inventory projection | P0 |
| T36 | Customers/security | Abandoned ownership/conversion | Core abandoned service | ADAPT | Checkout attempts | P0 |
| T37 | Customers | Contact normalization | Core customer service | ADAPT | Customer/contact | P1 |
| T38 | Pricing | Pricing snapshot chain | Core pricing/checkout | REWRITE | PricingSnapshot | P0 |
| T39 | Products | Variant/combination catalog | editor/meta/storefront | REWRITE | Catalog variants | P1 |
| T40 | Media | Media/variant relationship | upload/editor/import | REWRITE | Media graph | P2 |
| T41 | Architecture | Incremental compatibility facade | theme Core delegates | ADAPT | Migration adapters | P1 |
| T42 | Inventory | Non-atomic post-meta mutation | stock compatibility path | DO NOT USE | Transactional inventory | P0 |
| T43 | Architecture | Normal/MULTISITE source forks | edition trees | DO NOT USE | Packaging/config | P1 |
| T44 | Authorization | Sequential IDs as authorization | historical public routes | DO NOT USE | Grants/policy | P0 |
| T45 | Architecture | Giant mixed-responsibility files | `functions-core.php`; controllers | DO NOT USE | Bounded modules | P1 |
| T46 | Shipping | Parallel shipping implementations | legacy/canonical engines | DO NOT USE | Fulfillment service | P0 |
| T47 | Supply chain | Unsigned updater/licensing trust | updater/license paths | DO NOT USE | Release/security platform | P0 |
| T48 | Marketing | Scattered inline tracking | pixel/CAPI/render hooks | DO NOT USE | Event ledger/connectors | P1 |

## Totals

| COPY AS-IS | ADAPT | REWRITE | DO NOT USE | UNKNOWN | Total |
|---:|---:|---:|---:|---:|---:|
| 0 | 19 | 14 | 15 | 0 | 48 |

Highest-priority adoption set: T02 public grants, T03/T38 authoritative decimal pricing, T08/T35 transactional inventory, T12 secure integration transport, T13/T14 shipping/location typing, T33 application ownership, T34 checkout idempotency, and T36 abandoned ownership/conversion. T25, T27–T29, T31–T32, T42, T44, T46, and T47 are P0 prohibitions that define acceptance gates.
