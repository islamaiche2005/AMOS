# AMOS adoption plan

This plan adopts behavior and evidence, not WordPress storage or copied source. Each wave is independently gated and reversible. Source classifications come from `TREASURE_INDEX.md`.

## Wave 1 — Domain contracts

- **Treasures / treatment:** T01, T06, T14, T24, T33, T37, T41 `ADAPT`/`REWRITE`; explicitly reject T25, T32, T43, T45.
- **Dependencies:** tenant/store identity, UUID policy, decimal/time/address/contact value types, schema migration framework, application composition root.
- **Security:** tenant scope on every aggregate; opaque public identifiers; encrypted contact fields; least-privilege policies.
- **Tests:** type invariants, tenant isolation, status/state-machine contracts, locale/placeholder parity, compatibility fixture reads.
- **Migration impact:** create canonical IDs and alias/source-key maps; no EcomFlow writer cutover yet.
- **AMOS modules:** `core-domain`, `identity`, `catalog`, `orders`, `customers`, `localization`, migration adapters.

## Wave 2 — Orders and checkout

- **Treasures / treatment:** T01/T38 `REWRITE`; T02/T03/T05/T34 `ADAPT`; prohibit T27 and T44.
- **Dependencies:** Wave 1 identities, product reader, decimal money, promotion interface, transaction/outbox support.
- **Security:** operation-scoped capability grants, constant-time hash, expiry/rotation, object/tenant policy, server-owned prices, rate limits.
- **Tests:** create-only, replay, concurrent idempotency, manipulated price/total, quantity bounds, variant validation, wrong/cross-order token, authorized thank-you, upsell lock.
- **Migration impact:** dual-read EcomFlow snapshots; route new attempts to AMOS behind a feature flag; reconcile orders before writer cutover.
- **AMOS modules:** `checkout`, `orders`, `pricing`, `authorization`, `outbox`.

## Wave 3 — Inventory

- **Treasures / treatment:** T08/T35 `REWRITE`; use product/variant identities from T06/T07/T39; prohibit T42.
- **Dependencies:** transactional database, order events, variant catalog, idempotency keys, reconciliation tooling.
- **Security:** object/tenant authorization, immutable actor/source, invariant enforcement, no client deltas.
- **Tests:** atomic reservation races, release, sale, return, restock, manual adjustment, retry, negative prevention, projection rebuild.
- **Migration impact:** import an opening-balance movement per inventory item, reconcile `_product_qty` and `_product_stock`, then disable legacy decrements.
- **AMOS modules:** `inventory`, `orders`, `catalog`, `audit`, `outbox`.

## Wave 4 — Shipping and couriers

- **Treasures / treatment:** T09–T14 `ADAPT`; T15 `REWRITE`; prohibit T26, T28, T30, T31, T46.
- **Dependencies:** verified provider contracts, secret vault, secure HTTP client, location dataset/version, order/shipping snapshots.
- **Security:** strict HTTPS/origin policy, TLS, redaction, server-only credentials/labels, idempotent shipment commands, operation capability checks.
- **Tests:** provider contract fixtures; create/track/cancel/label; failed-cancel preservation; HOME/STOP_DESK; invalid desk/location; retry/error taxonomy; sandbox certification.
- **Migration impact:** map credentials without exposing values, import provider/location mappings, shadow requests, then one-provider-at-a-time cutover. Never delete remote shipments during rollback.
- **AMOS modules:** `fulfillment`, `connectors`, `locations`, `secrets`, `outbox`.

## Wave 5 — Customers and abandoned checkout

- **Treasures / treatment:** T16 `REWRITE`; T02/T34/T36/T37 `ADAPT`; prohibit T29/T44.
- **Dependencies:** Waves 1–2, consent/retention model, scheduler, order conversion transaction.
- **Security:** PII minimization/encryption, scoped grant, expiry, cross-tenant policy, explicit staff assignment, retention deletion/audit.
- **Tests:** create/update/renew, arbitrary ID/wrong token, cross-session token, one conversion, notification cancellation, retention expiry, conservative phone matching.
- **Migration impact:** import only active recovery records with provenance/expiry; do not auto-merge customers by phone; preserve conversion lineage.
- **AMOS modules:** `customers`, `checkout-attempts`, `authorization`, `scheduler`, `privacy`.

## Wave 6 — Marketing tracking

- **Treasures / treatment:** T19 `REWRITE`; reuse order/pricing snapshots from T01/T38; prohibit T48 and remaining T28 patterns.
- **Dependencies:** consent service, transactional outbox, connector registry, encrypted vendor secrets, authorized storefront event projection.
- **Security:** purpose/consent gate, PII minimization, server-only tokens, redacted logs, CSP, replay/dedupe controls.
- **Tests:** PageView/ViewContent/InitiateCheckout/Purchase mappings, Meta browser+CAPI shared ID, TikTok pair, Snap supported contract, refresh/retry dedupe, revoked consent, dead letter.
- **Migration impact:** shadow ledger with vendors disabled, compare payloads, enable per tenant/provider, remove inline WordPress emitters last.
- **AMOS modules:** `marketing-events`, `consent`, `connectors`, `outbox`, `storefront`.

## Wave 7 — Media

- **Treasures / treatment:** T17/T40 `REWRITE`; T18 `ADAPT`; product/variant ties from T06/T39.
- **Dependencies:** object storage, background transforms, content sniffing/scanning, catalog IDs, provenance/license policy.
- **Security:** MIME/content validation, size/pixel caps, SSRF-safe import, SVG isolation, ownership/object authorization, safe deletion.
- **Tests:** upload, derivative generation, ordered gallery, variant media, hero priority/lazy behavior, shared-asset deletion, orphan retention, provenance enforcement.
- **Migration impact:** inventory attachments and hashes, resolve shared references, quarantine unknown-rights demo assets, copy originals, verify derivatives before URL cutover.
- **AMOS modules:** `media`, `catalog`, `workers`, `storage`, `moderation`.

## Wave 8 — Analytics

- **Treasures / treatment:** T20 `ADAPT`; consume canonical events from Orders, Inventory, Customers, and Marketing.
- **Dependencies:** metric registry, tenant/timezone dimensions, event/read model, decimal warehouse types, retention policy.
- **Security:** tenant/role/agent scope, aggregate privacy, cache keys by scope, controlled export.
- **Tests:** formulas and inclusive/exclusive boundaries, status mappings, refunds/returns, source attribution, bot rules, agent visibility, dashboard provenance.
- **Migration impact:** backfill versioned facts, run EcomFlow/AMOS reconciliation with documented semantic differences, publish definitions before switching dashboards.
- **AMOS modules:** `analytics`, `reporting`, `events`, `authorization`.

## Wave 9 — Import and export

- **Treasures / treatment:** T21 `ADAPT`; use canonical T06/T07/T17/T35 models and reject title/post-meta identity.
- **Dependencies:** staging store, mapping UI/API, job orchestration, media transfer, source-key registry, validation schemas.
- **Security:** tenant/admin authorization, untrusted-file controls, SSRF-safe media, quotas, immutable audit, sensitive export approval.
- **Tests:** preview/diff, idempotent rerun, partial errors, retry/resume, variant/media/category mapping, stock reconciliation, rollback report, round-trip schema tests.
- **Migration impact:** preserve WooCommerce/EcomFlow source IDs, map `_product_stock` versus `_product_qty`, quarantine ambiguous rows, export signed reconciliation artifacts.
- **AMOS modules:** `imports`, `exports`, `catalog`, `media`, `inventory`, `jobs`.

## Wave 10 — AI and automation

- **Treasures / treatment:** T22 `REWRITE`; adapt secure transport intent from T12; prohibit T28/T31 patterns.
- **Dependencies:** connector registry, tenant secret vault, structured schemas, policy/tool authorization, job/audit/cost ledger, media provenance.
- **Security:** provider host allowlist, HTTPS/TLS/SSRF controls, secret redaction, prompt/tool policy, output sanitation, retention/consent, human approval for mutations.
- **Tests:** intercepted provider payloads, schema failures, prompt injection, unauthorized tool/object, key leakage, URL redirect/size bounds, retry/cancel, audit and budget limits.
- **Migration impact:** import connector configuration as vault references only, require tenant opt-in and provider policy acceptance, shadow generated output before enabling writes.
- **AMOS modules:** `ai-connectors`, `automation`, `secrets`, `policy`, `audit`, `jobs`, `media`.

## Cross-wave release and rollback gates

Every writer cutover requires snapshot export, reconciliation counts/totals, tenant-scoped feature flag, idempotent replay plan, observability, and a named rollback owner. Rollback routes new commands to the last reconciled writer, pauses AMOS outbox/connectors, preserves evidence and already-issued external IDs, and never compensates by deleting remote shipments or customer history blindly.

The P0 starting set is T02, T03/T38, T08/T35, T12–T14, T33, T34, and T36. Provider/dataset licenses and current contracts, variant price effects, legacy status aliases, and exporter existence are explicit `UNKNOWN` discovery inputs; they do not block building the safe contracts that reject ambiguity.
