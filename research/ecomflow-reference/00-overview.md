# AMOS reference package

This directory is the final R7 source-grounded extraction package for rebuilding EcomFlow concepts in AMOS. It combines current source authority, R1–R6 characterization, mocked integration tests, and disposable WordPress runtime evidence. Facts that source or runtime cannot establish are explicitly `UNKNOWN`; no section is left as an open-ended extraction placeholder.

No credential values, customer records, or production API calls were used. Source references point to repository paths and existing audit reports. `COPY AS-IS` is intentionally empty because the useful code is coupled to WordPress, undocumented third-party APIs, or provenance-sensitive data.

## Review coverage

| File | Domain | Final R7 coverage |
|---|---|---|
| `01-orders-checkout.md` | Orders and checkout | Runtime checkout/capability/idempotency and persistence risk |
| `02-pricing-discounts.md` | Pricing, coupons, offers, upsells | Full observed calculation chain; variant effects remain unknown |
| `03-products-variants.md` | Catalog and variants | Source-backed shape, rendered fixture, explicit unknowns |
| `04-inventory.md` | Inventory | Runtime effects, non-atomic risk, AMOS movement target |
| `05-shipping-couriers.md` | Shipping and 28 couriers | Deep protocol review, R6 ownership, R7 mocked suite |
| `06-locations.md` | Wilaya, commune, desks, mapping | Final source/fixture review and provenance decision |
| `07` | Customers and abandoned checkout | Runtime ownership/conversion and normalization review |
| `08` | Media and images | Upload/storage/deletion/performance/provenance review |
| `09`–`13` | Cross-cutting domains | Final pixel, metric, import, AI, performance, and i18n review |
| `14`–`16` | Reuse, rejection, adoption | Complete field matrix, anti-pattern register, ten AMOS waves |
| `TREASURE_INDEX.md` | Master index | All 48 treasures, destinations, priorities, and totals |

## Authoritative treasure register

Each ID has a complete record in the named domain file and a canonical row in `TREASURE_INDEX.md`.

| ID | Item | File | Classification |
|---|---|---|---|
| T01 | Order aggregate and snapshots | 01 | REWRITE |
| T02 | Public order capability boundary | 01 | ADAPT |
| T03 | Server-authoritative checkout calculation | 02 | ADAPT |
| T04 | Coupon and offer rules | 02 | REWRITE |
| T05 | Upsell eligibility and lock | 02 | ADAPT |
| T06 | Product metadata compatibility | 03 | REWRITE |
| T07 | Variant selection model | 03 | REWRITE |
| T08 | Inventory adjustment model | 04 | REWRITE |
| T09 | Explicit provider manifest | 05 | ADAPT |
| T10 | Provider capability contract | 05 | ADAPT |
| T11 | Neutral shipment request/service | 05 | ADAPT |
| T12 | Shipping HTTP and error boundary | 05 | ADAPT |
| T13 | Checkout shipping quote | 05 | ADAPT |
| T14 | Location normalization | 06 | ADAPT |
| T15 | Algeria location dataset | 06 | REWRITE |
| T16 | Abandoned-checkout linkage | 07 | REWRITE |
| T17 | Product media relationships | 08 | REWRITE |
| T18 | Image optimization and lazy-loading intent | 08 | ADAPT |
| T19 | Marketing event model | 09 | REWRITE |
| T20 | Dashboard metric definitions | 10 | ADAPT |
| T21 | Import compatibility adapter | 11 | ADAPT |
| T22 | AI provider boundary | 12 | REWRITE |
| T23 | Asset/cache policy | 13 | ADAPT |
| T24 | Translation-key catalog | 13 | ADAPT |
| T25 | Status and meta alias sprawl | 15 | DO NOT USE |
| T26 | Mocked shipping validation | 15 | DO NOT USE |
| T27 | Client-supplied prices | 15 | DO NOT USE |
| T28 | Credentials in URLs or weak TLS | 15 | DO NOT USE |
| T29 | Broad capabilities without object checks | 15 | DO NOT USE |
| T30 | Runtime provider source discovery | 15 | DO NOT USE |
| T31 | Raw provider-error propagation | 15 | DO NOT USE |
| T32 | Theme-owned domain lifecycle | 15 | DO NOT USE |
| T33 | Core application ownership boundary | 14 | ADAPT |
| T34 | Idempotent checkout-attempt state machine | 01 | ADAPT |
| T35 | Inventory availability compatibility service | 04 | REWRITE |
| T36 | Abandoned ownership and conversion command | 07 | ADAPT |
| T37 | Customer contact normalization | 07 | ADAPT |
| T38 | Pricing snapshot calculation chain | 02 | REWRITE |
| T39 | Product variant and combination catalog model | 03 | REWRITE |
| T40 | Media asset and variant relationship | 08 | REWRITE |
| T41 | Incremental compatibility facade | 14 | ADAPT |
| T42 | Non-atomic post-meta stock mutation | 15 | DO NOT USE |
| T43 | Normal/MULTISITE source forks | 15 | DO NOT USE |
| T44 | Sequential IDs as authorization | 15 | DO NOT USE |
| T45 | Giant mixed-responsibility files | 15 | DO NOT USE |
| T46 | Parallel shipping implementations | 15 | DO NOT USE |
| T47 | Unsigned updater/licensing trust | 15 | DO NOT USE |
| T48 | Scattered inline tracking | 15 | DO NOT USE |

| COPY AS-IS | ADAPT | REWRITE | DO NOT USE | Total |
|---:|---:|---:|---:|---:|
| 0 | 19 | 14 | 15 | 48 |

`UNKNOWN` treasure count is zero. `UNKNOWN` facts inside a classified treasure identify evidence limits rather than inventing behavior.

## Reading rules

- Source-derived courier endpoints and payloads are observations, not current vendor guarantees. Verify them against official provider documentation before AMOS integration or live testing.
- `HOME` and `STOP_DESK` are canonical delivery modes. “Pickup” is not treated as a synonym without provider evidence.
- Internal location indexes, Algerian wilaya codes, provider commune IDs, and provider desk IDs remain separate types.
- The current WordPress option store is a compatibility source, not the target secrets design.
