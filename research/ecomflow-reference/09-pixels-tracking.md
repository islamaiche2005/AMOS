# Pixels and marketing tracking

**Review state: FINAL R7 SOURCE REVIEW COMPLETE.** Sources: `functions-core.php`, integration settings, authorized thank-you rendering, notification scheduling, and `inc/traffic-tracker.php`. Runtime destinations were blank and external HTTP was blocked; no real tracking event was emitted.

## T19 — Marketing event model

- **Name:** Durable marketing event ledger and browser/server deduplication.
- **EcomFlow source:** browser Meta/TikTok/Snap code, Meta/TikTok server calls, Clarity bootstrap, order snapshots, and `_dz_purchase_pixel_fired`.
- **Current behavior:** Browser tags lazily load after interaction (with a fail-safe). Public pages emit PageView; product pages emit ViewContent and first form interaction emits InitiateCheckout/START_CHECKOUT. Only capability-authorized thank-you output emits Purchase/PlaceAnOrder from server-owned order data.
- **Inputs:** configured pixel IDs/tokens, authorized order ID, product/title/quantity, order total, currency, phone/name/email, browser/session identifiers.
- **Outputs:** vendor events and local session/metadata markers.
- **Dependencies:** inline JavaScript, WordPress options/meta/session storage, scheduled notification job, vendor HTTP endpoints.
- **WordPress coupling:** Very high in trigger placement and persistence.
- **Security:** Tokens must be server-side, request URLs/logs must not expose credentials, PII hashing is not consent, and thank-you capability must precede data/event rendering.
- **Strengths:** Purchase values come from the persisted order; browser/server Meta event IDs can align; event emission is gated by possession proof.
- **Problems:** Inline code is scattered, session dedupe is not durable, server delivery has no durable outbox/retry ledger, consent management was not found, Meta CAPI keeps an access token in the URL, and raw Clarity code can be echoed when it is not a simple ID.
- **AMOS recommendation:** `MarketingEvent` plus append-only `EventLedger`, one stable event UUID shared across browser/server, consent/purpose fields, provider-specific delivery attempts, encrypted secrets, retry/dead-letter state, and authorized snapshot projection.
- **Classification:** **REWRITE**.

## Source-backed event catalog

| Provider | Settings | Browser events | Server events | IDs and values | Dedupe / matching |
|---|---|---|---|---|---|
| Meta | Up to three pixel IDs and a CAPI token | PageView; ViewContent; InitiateCheckout; Purchase | Purchase | Product IDs/name, value, DZD, quantity; Purchase uses `order_{id}` | Browser session key; server event ID aligns; browser hashes phone/first name and CAPI hashes phone/email/name |
| TikTok | Up to three pixel IDs and CAPI token | page; ViewContent; InitiateCheckout; PlaceAnOrder | PlaceAnOrder | Content IDs/name, value, DZD, quantity; `order_{id}` | Browser session key; CAPI hashes phone/email |
| Snapchat | Up to three pixel IDs | VIEW_CONTENT; START_CHECKOUT; PURCHASE | None proven | Item IDs, price, currency, number of items, transaction ID | Browser session key only; server-side equivalent is **UNKNOWN** |
| Clarity | Clarity ID or stored code | Session/page instrumentation | None | No commerce event mapping found | Consent boundary is **UNKNOWN** |

`_dz_purchase_pixel_fired` is written during authorized thank-you handling, but browser suppression uses `sessionStorage`. Server CAPI runs from `dz_send_order_notifications_event` through a transient which is then deleted. Neither is a durable exactly-once delivery ledger. Event retention, current vendor schemas, consent jurisdiction, and non-listed tracking integrations remain **UNKNOWN** and require explicit integration review.

AMOS must not copy inline WordPress tracking. It should project normalized order events through an outbox, render browser tags only after consent, and reconcile every provider attempt against the same tenant-scoped event record.
