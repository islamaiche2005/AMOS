# Shipping and couriers

**Review state: FINAL R7 SOURCE, MOCK, AND OWNERSHIP REVIEW COMPLETE.** No production courier API was called. All endpoint, authentication, payload, and capability statements are source-derived and must be checked against current official provider documentation before AMOS uses them; current vendor contracts remain `UNKNOWN` until that verification.

## Canonical runtime shape

```text
Compatibility caller / admin action / cron
    -> EF_Shipping_Service
       -> server-derived EF_Shipment_Request or stored tracking context
       -> EF_Shipping_Provider_Registry (explicit 28-provider manifest)
       -> EF_Shipping_Provider_Adapter (declared capabilities + credential fields)
       -> retained protocol builder
       -> EF_Shipping_HTTP (HTTPS, verified TLS, no redirects, bounded response)
       -> EF_Shipping_Error (redacted taxonomy)
       -> EF_Shipping_Order (persist only validated results)
```

Shipment creation, tracking, cancellation, update, labels, provider rates, credential checks, and provider location lookups enter through the registry/service. Unsupported operations return `UNSUPPORTED_OPERATION`; the registry never substitutes an unrelated courier. Old callable names remain as adapters for existing runtime references.

## Treasure records

### T09 — Explicit provider manifest

- **Name:** Explicit provider manifest and alias resolver.
- **EcomFlow source:** `source/ecomflow-core/src/Shipping/provider-manifest.php`; `class-shipping-registry.php`; former discovery in theme `ef-shipping-engine.php` and CourierDZ `ShippingService`.
- **Current behavior:** Loads 28 reviewed definitions without parsing PHP source; resolves class names, case, and known legacy aliases; rejects unknown providers.
- **Inputs:** Provider slug, class-style name, or known compatibility alias.
- **Outputs:** Stable provider metadata and a protocol adapter.
- **Dependencies:** Provider classes remain available for legacy CourierDZ callers; active service depends only on manifest metadata and retained protocol builders.
- **WordPress coupling:** Low except for EcomDelivery credential-mode selection and the generic Ecotrack URL option.
- **Security concerns:** Allow-list domains and providers; do not permit request-controlled base URLs.
- **Good parts:** Deterministic discovery, one list for normal/MULTISITE, explicit failure, no source regex.
- **Known problems:** Domains and vendor capabilities are source snapshots and have not been verified live.
- **Recommended AMOS design:** Versioned provider configuration in code with audited aliases and environment-controlled credentials.
- **Classification:** **ADAPT**.

### T10 — Provider capability contract

- **Name:** Provider capability and credential-requirement contract.
- **EcomFlow source:** `class-shipping-contract.php`; `class-shipping-registry.php`.
- **Current behavior:** Every adapter exposes metadata, capability names, logical credential fields, create, and generic execute; absence means unsupported.
- **Inputs:** Operation name and provider-neutral context.
- **Outputs:** Typed success data or normalized unsupported/error response.
- **Dependencies:** Registry capability table and protocol adapters.
- **WordPress coupling:** Low; interface syntax and `WP_Error` are the main coupling.
- **Security concerns:** Never infer support from method presence; never return credential values; authorize the order before dispatch.
- **Good parts:** Stops cross-provider fallback and makes partial integrations visible.
- **Known problems:** Capability declarations are statically characterized, not contract-tested against live vendors.
- **Recommended AMOS design:** TypeScript discriminated capabilities with per-operation request/response schemas and conformance fixtures.
- **Classification:** **ADAPT**.

### T11 — Neutral shipment request and service

- **Name:** Canonical shipment orchestration.
- **EcomFlow source:** `class-shipping-service.php`, `class-shipping-order.php`, `class-shipping-contract.php`.
- **Current behavior:** Validates order type, derives recipient/COD/product/mode on the server, calls the exact adapter, requires a scalar tracking ID, removes raw provider data, then records shipment metadata.
- **Inputs:** Authorized order ID, provider ID, canonical delivery mode, optional provider desk ID.
- **Outputs:** Tracking ID, safe tracking URL/label reference, persisted provider/mode/status metadata.
- **Dependencies:** Order repository adapter, provider registry, location mapping, protocol builders.
- **WordPress coupling:** Medium; orchestration is portable while data access and errors use WordPress.
- **Security concerns:** Idempotent create, object authorization at controllers, server-derived COD, response validation, and PII minimization.
- **Good parts:** Central dispatch and persistence-after-confirmation prevent unrelated fallbacks and empty tracking records.
- **Known problems:** No durable request hash/idempotency record, transactional outbox, or canonical provider status dictionary.
- **Recommended AMOS design:** `CreateShipment` command with an idempotency key, typed shipment aggregate, encrypted credential reference, and outbox event.
- **Classification:** **ADAPT**.

### T12 — Shipping HTTP and error boundary

- **Name:** Secure courier transport and normalized errors.
- **EcomFlow source:** `class-shipping-http.php`; `EF_Shipping_Error`; label validation in `class-shipping-labels.php`.
- **Current behavior:** Allows HTTPS only, uses safe WordPress HTTP, verifies TLS, refuses redirects, bounds timeout/response size, maps HTTP/exception classes to a redacted taxonomy, and validates labels as trusted URLs or PDF bytes.
- **Inputs:** Allow-listed HTTPS endpoint, sanitized request, provider response/status/retry header.
- **Outputs:** Provider response for an adapter or categories `AUTHENTICATION`, `VALIDATION`, `RATE_LIMIT`, `NETWORK`, `REMOTE_SERVER`, `INVALID_LOCATION`, `UNSUPPORTED_OPERATION`, `DUPLICATE`, `NOT_FOUND`, `UNKNOWN`.
- **Dependencies:** WordPress safe HTTP and `WP_Error`.
- **WordPress coupling:** Medium.
- **Security concerns:** Host allow-lists, DNS rebinding protection, log redaction, response-size limits, and no credential query strings.
- **Good parts:** Raw remote bodies and exception messages do not cross the public service boundary; retry hints survive safely.
- **Known problems:** Provider-specific retry/backoff and structured error mappings remain incomplete.
- **Recommended AMOS design:** Shared fetch client with per-provider origin policy, typed redacted failures, observability IDs, circuit breakers, and secret-safe logs.
- **Classification:** **ADAPT**.

### T13 — Checkout shipping quote

- **Name:** Internal-location checkout shipping quote.
- **EcomFlow source:** `class-shipping-rates.php`; compatibility wrapper `dz_get_server_shipping_quote`; location JSON/option override.
- **Current behavior:** Validates an active internal location and exact public `home`/`desk` mode, reads configured home or first desk price, then applies eligible free shipping.
- **Inputs:** Internal location key/name, delivery type, product IDs, offer-level force-free flag.
- **Outputs:** Nonnegative shipping amount or a safe validation error.
- **Dependencies:** Canonical location loader and product free-shipping metadata.
- **WordPress coupling:** Medium to high in storage.
- **Security concerns:** Browser price is display-only; validate config before waiving price; use decimal money in AMOS.
- **Good parts:** Preserves Security Batch 1’s server-authoritative boundary and centralizes abandoned/admin automatic quoting.
- **Known problems:** Commune/provider do not affect checkout price, desk pricing uses the first internal desk record, and provider fees are separate.
- **Recommended AMOS design:** Versioned `ShippingQuote` policy with explicit destination/mode/rule sources and immutable order snapshot.
- **Classification:** **ADAPT**.

## Provider capability matrix

Provider source paths are `inc/CourierDZ/src/ShippingProviders/<Class>.php`; active protocol builders are in `inc/ef-shipping-engine.php`. `Y` means source support, `N` means the canonical contract refuses the operation, and `Conditional` is resolved before dispatch. All 28 physical providers are `PARTIAL` because none has live conformance evidence for a complete AMOS contract. The generic Ecotrack compatibility alias is `LEGACY` and is not a 29th UI provider.

| Provider | Source class | Auth observed | Create | Track | Cancel | Rates | Label | HOME / STOP_DESK | Location behavior | Error handling | Class | Defect / AMOS treatment |
|---|---|---|:---:|:---:|:---:|:---:|:---:|---|---|---|---|---|
| Anderson Delivery | AndersonDeliveryProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Internal mapping; Ecotrack wilaya fees | Canonical redaction | PARTIAL | Shared Ecotrack assumption; ADAPT after vendor verification |
| Areex | AreexProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| BA Consult | BaConsultProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Conexlog | ConexlogProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Coyote Express | CoyoteExpressProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| DHD | DhdProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Internal code/text; Ecotrack fee list | Canonical redaction | PARTIAL | Best Ecotrack fixture coverage; ADAPT |
| Distazero | DistazeroProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Shared Ecotrack assumption; ADAPT after verification |
| 48Hr Livraison | E48hrLivraisonProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Ecom Delivery DZ | EcomDeliveryProvider | ID+token or Bearer token | Y | Conditional | Conditional | Conditional | Conditional | Y / Y | Procolis or Ecotrack mapping | Canonical redaction | PARTIAL | Credential-selected protocol is ambiguous; split into explicit AMOS configs |
| FRET.Direct | FretdirectProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Internal mapping; Ecotrack wilaya fees | Canonical redaction | PARTIAL | Shared Ecotrack assumption; ADAPT after verification |
| GOLIVRI | GolivriProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Maystro Delivery | MaystroDeliveryProvider | `Authorization: Token` | Y | N | N | N | Y | Y / Y | Remote commune ID lookup/cache | Canonical redaction | PARTIAL | Numeric-ID fallback may be wrong; build verified adapter |
| Mono Hub | MonoHubProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Internal mapping; Ecotrack wilaya fees | Canonical redaction | PARTIAL | Shared Ecotrack assumption; ADAPT after verification |
| MSM Go | MsmGoProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Negmar Express | NegmarExpressProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Noest Express | NoestExpressProvider | JSON/query API token + user GUID | Y | Y | Y | N | Y | Y / Y | Internal wilaya/commune mapping | Canonical redaction; URL label hidden | PARTIAL | Credentials appear in vendor label endpoint; proxy bytes in AMOS |
| Packers | PackersProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Internal mapping; Ecotrack wilaya fees | Canonical redaction | PARTIAL | Shared Ecotrack assumption; ADAPT after verification |
| Prest | PrestProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| RB Livraison | RbLivraisonProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Rex Livraison | RexLivraisonProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Rocket Delivery | RocketDeliveryProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Salva Delivery | SalvaDeliveryProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Speed Delivery | SpeedDeliveryProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| TSL Express | TslExpressProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| WorldExpress | WorldexpressProvider | Bearer token | Y | Y | Y | Y | Y | Y / Y | Same | Canonical redaction | PARTIAL | Same |
| Yalidine | YalidineProvider | X-API-ID + X-API-TOKEN | Y | Y | Y | Y | Y | Y / Y | Remote wilaya, commune, center IDs | Canonical redaction | PARTIAL | Strongest location API; verify current schema/status/rates |
| Yalitec | YalitecProvider | X-API-ID + X-API-TOKEN | Y | Y | Y | Y | Y | Y / Y | Same API shape on Yalitec origin | Canonical redaction | PARTIAL | Previously routed to Yalidine; corrected, still needs vendor proof |
| ZR Express | ZRExpressProvider | ID + token headers | Y | N | N | Y | N | Y / Y | Internal wilaya/commune mapping | Canonical redaction | PARTIAL | Active header names differ from CourierDZ class; verify and rewrite |
| Ecotrack (generic alias) | Legacy resolver + `ecotrack-api.php` | Bearer token | Y | Y | Y | Y | Y | Y / Y | Configurable HTTPS origin, DHD fallback | Canonical redaction | LEGACY | Compatibility only; use an explicit provider in AMOS |

Classification totals including the generic alias: **FULL 0, PARTIAL 28, STUB 0, LEGACY 1, BROKEN 0, UNKNOWN 0**.

## Yalidine deep record

- **Source assumptions:** Base `https://api.yalidine.app/v1/`; Yalitec uses the same apparent API shape at `https://api.yalitec.me/v1/`. R5 fixed inherited domain selection to use the selected provider.
- **Credential fields:** Provider-specific ID and token sent as `X-API-ID` and `X-API-TOKEN`. Cache keys include provider origin/account identity; values are never documented here.
- **Payload:** Parcel list with order/reference, recipient names/phone/address, destination wilaya/commune, product list, COD `price`, insurance/value fields, dimensions/weight, `is_stopdesk`, and optional `stopdesk_id`.
- **Create:** Resolve wilaya, validate/match commune, validate desk availability when requested, POST `parcels/`, require returned tracking before local persistence.
- **Track/update/cancel:** GET parcel/history shapes, PATCH `parcels/{tracking}`, DELETE parcel. Failed or unconfirmed delete keeps local tracking unless an explicit privileged force-local path is chosen.
- **Labels:** Parcel retrieval yields a label URL; the canonical layer accepts only HTTPS hosts equal to or beneath the selected provider origin and otherwise rejects it.
- **Locations:** `wilayas/`, `communes/`, `centers/`; remote data caches for 12 hours per provider/account. Stop-desk requires commune `has_stop_desk` and a matching center ID.
- **Rates:** `fees/` from/to wilaya. The local calculator derives delivery, COD, insurance, overweight and return values, but `total_fee` currently includes only delivery plus overweight. It uses volumetric factor `0.0002`, a 5-unit threshold, and the first `per_commune` entry—unsafe assumptions for AMOS.
- **Errors/rate limits:** Canonical HTTP maps 401/403, 404, 409, 422, 429 plus `Retry-After`, and 5xx without provider bodies. No source-defined request quota or retry schedule was found.
- **Duplication:** Active engine, `Yalidine_API`, CourierDZ integration/provider classes, and Yalitec inheritance overlap.
- **Reusable concept:** Provider-isolated client, remote location IDs, desk validation, capability declaration, and preserving tracking on cancel failure.
- **Verify later:** Official base URLs, auth headers, parcel schemas, pagination, rate semantics/units, webhook availability, status dictionary, cancellation guarantees, label-host policy, quotas, and idempotency support.

## DHD deep record

- **Source assumptions:** DHD is modeled as an Ecotrack-family tenant at `https://dhd.ecotrack.dz/`.
- **Credential fields:** One Bearer token; provider-specific token with generic/DHD compatibility fallbacks.
- **Payload:** `reference`, `nom_client`, `telephone`, `adresse`, `commune`, numeric `code_wilaya`, COD `montant`, `produit`, `type=1`, and `stop_desk` 0/1.
- **Create:** POST `api/v1/create/order`; require a scalar tracking value before saving `_ef_shipping_*` metadata.
- **Track:** GET `api/v1/get/tracking/info?tracking=...`; several historical response shapes are parsed and native text is stored. Canonical status remains `UNKNOWN` because no proven mapping exists.
- **Cancel/update/label:** DELETE `api/v1/delete/order`, POST `api/v1/update/order`, GET `api/v1/get/order/label`; known 404 cancel and 422 update compatibility semantics remain behind the secure transport.
- **Locations/rates:** GET `api/v1/get/wilayas` and `api/v1/get/fees`; create uses the internal mapped wilaya and normalized commune text rather than a proven provider commune ID.
- **HOME/STOP_DESK:** `stop_desk` is a boolean flag; no provider desk ID is used in the observed DHD payload.
- **Errors/rate limits:** Same canonical HTTP taxonomy; no vendor quota found in source.
- **Duplication:** DHD class, shared Ecotrack integration, active engine, and legacy `ecotrack-api.php` overlap.
- **Reusable concept:** Shared tenant protocol adapter with provider-specific origin and credentials.
- **Verify later:** DHD tenant support for every endpoint, field names/types, successful/not-found response schemas, label format, commune requirements, statuses, quotas, and idempotency.

## Ecotrack generic deep record

- **Source assumptions:** The legacy direct wrapper defaults to `https://ecotrack.dz`; canonical compatibility resolves an explicitly configured HTTPS `dz_shipping_api_url` or the DHD tenant. Physical Ecotrack-family couriers use their manifest origins.
- **Credential fields:** Bearer token; selected-provider token, generic Ecotrack token, and DHD compatibility fallback exist in WordPress options.
- **Payload/operations:** Same shared fields and endpoints characterized for DHD: create, tracking, delete, update, label, wilayas, and fees.
- **Locations/modes:** Internal wilaya code and normalized commune text; `stop_desk` flag only. Internal IDs and provider IDs are not interchangeable.
- **Errors:** Canonical normalization contains raw response bodies, validates HTTPS, and preserves only status/category/retry metadata.
- **Duplication:** 22 tenant classes inherit one Ecotrack integration while the active engine separately implements the same protocol; the generic wrapper adds a third compatibility surface.
- **Reusable concept:** A parameterized tenant adapter can replace per-tenant protocol duplication, while manifest entries retain distinct identity/origin.
- **Known defects:** Generic provider identity is ambiguous, source-defined payload parsers accept many shapes, and vendor contract drift is untested.
- **Verify later:** Official Ecotrack multi-tenant contract, whether endpoints truly match every tenant, auth/token scope, location IDs, rate data, status codes, webhooks, quotas, and request idempotency.

## Credential storage and status model

R5 exposes logical credential requirements but retains WordPress options for compatibility. AMOS should store encrypted secrets outside domain records, expose only references/last-tested timestamps, rotate per provider/store, and never place secrets in a client-visible URL. Native provider statuses are preserved for operators; AMOS needs a separately versioned mapping into canonical states after each vendor is verified.

## R6 plugin ownership and transition

The single canonical R5 implementation now lives in `source/ecomflow-core/src/Shipping/`: contract/request/error types, explicit manifest, credential resolver, provider adapter, service, HTTP policy, labels, locations, checkout rates, and order metadata adapter. The same 28-entry manifest serves normal and MULTISITE. Former theme files under `inc/shipping/` are compatibility loaders only and declare no canonical shipping class.

Provider-specific protocol builders still live in each theme's `inc/ef-shipping-engine.php`, `inc/class-yalidine-api.php`, and CourierDZ tree. The plugin reaches them through `EcomFlow_Core_Theme_Bridge`, which registers the active theme root. This is a documented transitional dependency: plugin services are the entry point, while provider extraction is POST-R7 work. If the plugin directory is installed but inactive, the theme compatibility loader boots it once. If the files are physically absent, theme bootstrap continues and canonical quote calls fail explicitly rather than declaring a second shipping core. R7 mock suites covered registry resolution, unsupported operations, create/track/cancel, preservation after failed cancellation, label validation, HOME/STOP_DESK, invalid location/desk, secure HTTP, and redacted errors.

Preserved rules: shipping prices come from server location configuration; `STOP_DESK` requires the desk path and its ID must never be substituted with a wilaya/commune ID; provider capabilities are explicit; unsupported operations return an error; tracking is saved only after a scalar remote tracking ID; a failed remote cancellation does not erase valid local tracking; HTTP failures expose category/status/retry metadata without raw provider bodies.
