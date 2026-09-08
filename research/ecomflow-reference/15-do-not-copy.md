# Patterns AMOS must not copy

These eight entries are the `DO NOT USE` records counted in `00-overview.md`. They record hazards and their replacements, not reusable implementations.

## T25 — Status and meta alias sprawl

- **Name:** Multiple ungoverned names for one field/state.
- **EcomFlow source:** Product/order meta tables in `research/ecomflow-audit/04-data-model.md`; legacy/current status and shipping keys.
- **Current behavior:** Callers read/write different aliases and sometimes update meta status without post status.
- **Inputs:** Loosely named post meta and status strings.
- **Outputs:** Inconsistent queries, displays, cron selection, and analytics.
- **Dependencies:** Nearly every WordPress subsystem.
- **WordPress coupling:** Complete.
- **Security concerns:** Authorization and state preconditions can be evaluated against stale aliases.
- **Good parts:** Compatibility reads reveal the migration vocabulary.
- **Known problems:** No single source of truth or enforceable schema.
- **Recommended AMOS design:** Canonical typed columns/enums plus an isolated reconciliation importer.
- **Classification:** **DO NOT USE**.
## T26 — Mocked shipping validation

- **Name:** Production path backed by `MockValidator`.
- **EcomFlow source:** CourierDZ validation setup and provider declarations described in the shipping audit.
- **Current behavior:** Declared rules appear present while `fails()` always returns false.
- **Inputs:** Provider order payload.
- **Outputs:** False assurance that malformed data was validated.
- **Dependencies:** CourierDZ service/provider classes.
- **WordPress coupling:** Low; the defect is architectural.
- **Security concerns:** Invalid recipient, amount, location, or credentials may reach remote APIs.
- **Good parts:** Rule declarations can inform new schemas after independent review.
- **Known problems:** Validation is nonfunctional and misleading.
- **Recommended AMOS design:** Executable per-operation schemas with negative tests and adapter conformance fixtures.
- **Classification:** **DO NOT USE**.

## T27 — Client-supplied prices

- **Name:** Browser-authoritative product/shipping/upsell amounts.
- **EcomFlow source:** Pre-Security-Batch-1 checkout and upsell fields documented in the security audit.
- **Current behavior:** Historical handlers accepted monetary values from requests; the active hardened path now recalculates them.
- **Inputs:** Browser price fields.
- **Outputs:** Manipulable totals and COD amount.
- **Dependencies:** Checkout/order handlers.
- **WordPress coupling:** None; this is a universal anti-pattern.
- **Security concerns:** Direct revenue loss and corrupted fulfillment records.
- **Good parts:** Existing regression assertions precisely characterize the required rejection boundary.
- **Known problems:** Compatibility handlers can reintroduce the flaw if bypass paths return.
- **Recommended AMOS design:** Server-side decimal calculation from versioned catalog/promotion/location rules only.
- **Classification:** **DO NOT USE**.

## T28 — Credentials in URLs or weak TLS

- **Name:** Secret-bearing URLs and disabled certificate verification.
- **EcomFlow source:** Historical shipping/AI/Sheets/heartbeat calls and Noest label URL behavior in prior audit findings.
- **Current behavior:** R5 removed shipping TLS bypasses and prevents returning Noest’s credential-bearing label URL; R7 contained production AI calls behind safe HTTPS/TLS handling and moved the Gemini key to a header. A legacy Google Sheets path still disables TLS verification and remains POST-R7 hardening.
- **Inputs:** API tokens, IDs, license/customer data, remote URL.
- **Outputs:** Potential proxy/log/history leakage or interception.
- **Dependencies:** External integrations and HTTP clients.
- **WordPress coupling:** Low.
- **Security concerns:** Credential disclosure, MITM, SSRF, redirect exfiltration, and persistent logs.
- **Good parts:** None in the unsafe transport pattern; R5’s secure wrapper is the replacement evidence.
- **Known problems:** Vendor APIs may require awkward query credentials; those must remain server-side.
- **Recommended AMOS design:** Encrypted secret manager, strict origin policy, verified TLS, no redirects, server-side label proxy, and redacted telemetry.
- **Classification:** **DO NOT USE**.

## T43 — Normal/MULTISITE source forks

- **Name:** Copying an edition tree as a second source of truth.
- **EcomFlow source:** `source/ecomflow-theme/ecomflow-theme MULTISITE/` versus the normal theme tree.
- **Current behavior:** 211 MULTISITE files exist; 166 are byte-identical and 43 corresponding files differ, plus asymmetric packaging files.
- **Inputs/outputs:** One intended feature produces two manually synchronized implementations and packages.
- **Dependencies / WordPress coupling:** Theme templates, hooks, assets, locale catalogs, admin UI; complete coupling.
- **Security:** A fix can land in one edition only, leaving a known vulnerability or invariant mismatch in the other.
- **Strengths:** Makes edition packaging visible and deployable today.
- **Problems:** Review/test duplication, drift, ambiguous authority, and 78.67% byte-identical duplication.
- **AMOS recommendation:** One business/application package with edition configuration and thin presentation/packaging overlays; verify overlays by contract tests before retiring the fork.
- **Classification:** **DO NOT USE**.

## T44 — Sequential IDs as authorization

- **Name:** Treating an order or abandoned post ID as possession proof.
- **EcomFlow source:** Historical thank-you, public order, abandoned update, and upsell routes before Security Batch 1.
- **Current behavior:** Critical paths now require scoped opaque capabilities, but numeric IDs remain record locators.
- **Inputs/outputs:** Guessable integer input could otherwise reveal PII or mutate another record.
- **Dependencies / WordPress coupling:** Post IDs and public query/AJAX routes; concept is platform-independent.
- **Security:** Enumeration, PII disclosure, horizontal mutation, and replay.
- **Strengths:** Integer IDs remain useful internal keys, never public authority.
- **Problems:** Nonces do not turn an object ID into authorization.
- **AMOS recommendation:** UUID/opaque public locator plus operation-scoped grant or authenticated policy decision, expiry, audit, and rotation.
- **Classification:** **DO NOT USE**.

## T45 — Giant mixed-responsibility files

- **Name:** Combining boot, persistence, pricing, tracking, rendering, and integrations in one file.
- **EcomFlow source:** `functions-core.php`, `inc/theme-core-init.php`, and the pre-R2 dashboard monolith.
- **Current behavior:** R2/R6 established module boundaries, but compatibility/controller and tracking code remain large.
- **Inputs/outputs:** Unrelated hooks and data flows share global state and load order.
- **Dependencies / WordPress coupling:** Broad WordPress APIs and most commerce domains.
- **Security:** Authorization and sanitization become inconsistent; duplicate hooks and hidden side effects are difficult to prove absent.
- **Strengths:** Provides behavior evidence for extraction.
- **Problems:** High change blast radius, poor ownership, slow review, and hard unit testing.
- **AMOS recommendation:** Bounded modules with explicit interfaces, composition root, command/query handlers, and dependency-level tests.
- **Classification:** **DO NOT USE**.

## T46 — Parallel shipping implementations

- **Name:** Multiple independently callable shipping engines/adapters.
- **EcomFlow source:** legacy Yalidine class, `EF_Shipping_Engine`, CourierDZ providers, and the R5 canonical service.
- **Current behavior:** Canonical plugin entry points now own dispatch, but theme protocol builders remain transitional dependencies.
- **Inputs/outputs:** Same shipment intent can otherwise produce different payloads, persistence, and error handling.
- **Dependencies / WordPress coupling:** Courier credentials/options, orders/meta, remote HTTP; high coupling.
- **Security:** Bypassed redaction/TLS/authorization and duplicate live shipment creation.
- **Strengths:** Historical adapters supplied protocol fixtures and the manifest inventory.
- **Problems:** Capability drift, inconsistent cancellation/label semantics, and unclear owner.
- **AMOS recommendation:** One provider registry and command service; adapters implement a typed contract and are unreachable except through the service/idempotency boundary.
- **Classification:** **DO NOT USE**.

## T47 — Unsigned updater/licensing trust

- **Name:** Trusting remotely supplied update/license state without signed artifacts and isolated mutation authority.
- **EcomFlow source:** licensing/updater paths identified by the security and architecture audits.
- **Current behavior:** Public licensing mutation was contained earlier; R7 deliberately did not change updater/licensing contracts.
- **Inputs/outputs:** Remote metadata/artifacts and license state can influence installed code or access.
- **Dependencies / WordPress coupling:** WordPress update hooks/options and external licensing service.
- **Security:** Supply-chain compromise, replay/downgrade, public state mutation, secret leakage, and availability coupling.
- **Strengths:** Central licensing/update intent is operationally useful.
- **Problems:** Signature/provenance guarantees are not established by repository evidence.
- **AMOS recommendation:** Signed immutable artifacts, pinned issuer/key rotation, checksum and version policy, authenticated server-only license commands, audit trail, and fail-safe rollback.
- **Classification:** **DO NOT USE**.

## T48 — Scattered inline tracking

- **Name:** Rendering vendor scripts and commerce-event decisions across templates/hooks.
- **EcomFlow source:** pixel, CAPI, Clarity, product, and thank-you logic in `functions-core.php` and settings.
- **Current behavior:** Events work from order snapshots but dedupe and delivery markers are split among inline JavaScript, session storage, post meta, scheduled callbacks, and transients.
- **Inputs/outputs:** Customer/order snapshots and consent-sensitive identifiers produce browser/server vendor calls.
- **Dependencies / WordPress coupling:** Rendering hooks, options, session storage, cron, provider APIs; very high coupling.
- **Security:** Secret/PII leakage, event replay, unconsented processing, raw-code injection, and unverifiable delivery.
- **Strengths:** Event names and commercial payload semantics are useful source evidence.
- **Problems:** No single ledger, owner, consent gate, delivery state, or dead-letter process.
- **AMOS recommendation:** Central consent-aware marketing event service, outbox/ledger, shared browser/server event ID, provider connectors, retry policy, and redacted audit.
- **Classification:** **DO NOT USE**.

## T29 — Broad capabilities without object checks

- **Name:** Generic role checks for arbitrary object mutation.
- **EcomFlow source:** Historical admin AJAX actions using broad `edit_posts`; security audit and containment batches.
- **Current behavior:** Some remediated paths check assignment/object capability, while the wider audit found inconsistent coverage.
- **Inputs:** Authenticated request and arbitrary post IDs.
- **Outputs:** Order/product/abandoned-record mutation outside intended scope.
- **Dependencies:** WordPress roles, nonces, agent assignment.
- **WordPress coupling:** High.
- **Security concerns:** Horizontal privilege escalation and cross-store data access.
- **Good parts:** Existing object-assignment helpers provide behavior to preserve.
- **Known problems:** Nonces prove request origin, not object authorization.
- **Recommended AMOS design:** Central policy engine checking tenant, role, ownership/assignment, action, and current state.
- **Classification:** **DO NOT USE**.

## T30 — Runtime provider source discovery

- **Name:** Parsing provider PHP files to construct a registry.
- **EcomFlow source:** Former `EF_Shipping_Engine` and CourierDZ discovery logic removed by R5.
- **Current behavior:** Historically globbed files and regex-parsed class source; R5 uses an explicit manifest.
- **Inputs:** Filesystem names and source text.
- **Outputs:** Fragile provider list/capabilities.
- **Dependencies:** Deployment layout and regex assumptions.
- **WordPress coupling:** Low.
- **Security concerns:** Unexpected files can alter runtime behavior; review and deployment become nondeterministic.
- **Good parts:** It exposed the provider inventory used to create the reviewed manifest.
- **Known problems:** Drift, load-order failure, parse ambiguity, and no capability evidence.
- **Recommended AMOS design:** Compile-time provider registration with explicit versioned metadata.
- **Classification:** **DO NOT USE**.

## T31 — Raw provider-error propagation

- **Name:** Returning remote body/exception text to users.
- **EcomFlow source:** Historical branches in courier protocol builders; replaced at the R5 service boundary.
- **Current behavior:** Internal builders may compose verbose errors, but canonical operations now return only safe category/status/retry data.
- **Inputs:** Provider body, HTML, exception, credentials or recipient context.
- **Outputs:** Previously leaked detail; now a normalized public failure.
- **Dependencies:** Courier adapters and admin AJAX.
- **WordPress coupling:** Low.
- **Security concerns:** Secret, PII, infrastructure, and vendor-response disclosure.
- **Good parts:** Native diagnostics may be useful only in separately redacted internal telemetry.
- **Known problems:** Ad hoc string sanitization cannot reliably identify secrets.
- **Recommended AMOS design:** Public error codes plus secured structured logs with explicit field allow-lists and correlation IDs.
- **Classification:** **DO NOT USE**.

## T32 — Theme-owned domain lifecycle

- **Name:** Commerce state and integrations booting only with the active presentation theme.
- **EcomFlow source:** `functions-core.php`, theme hooks, CPT/status/cron/table registration, and architecture audit.
- **Current behavior:** Products, orders, shipping, analytics, integrations, and migrations are coupled to theme activation and rendering.
- **Inputs:** Theme lifecycle and request hooks.
- **Outputs:** Domain registration, jobs, routes, schema side effects, and presentation.
- **Dependencies:** Active WordPress theme.
- **WordPress coupling:** Complete.
- **Security concerns:** Presentation changes can disable controls/jobs or alter domain boot order.
- **Good parts:** The current code reveals end-to-end behavior for extraction tests.
- **Known problems:** No stable application boundary, migrations, or deploy-independent workers.
- **Recommended AMOS design:** Domain services, API, workers, and schema lifecycle independent from storefront rendering.
- **Classification:** **DO NOT USE**.

## T42 — Non-atomic post-meta stock mutation

- **Name:** Read/check/decrement stock through unrelated metadata writes.
- **EcomFlow source:** `source/ecomflow-core/src/Inventory/class-inventory-service.php` as compatibility behavior; checkout and inventory AJAX wrappers; `_product_qty`/`_out_of_stock` meta.
- **Current behavior:** Checkout reads availability, later increments sales, subtracts quantity, and updates an out-of-stock flag through separate WordPress calls. Admin writes quantity and flag separately.
- **Inputs:** Mutable product meta, requested/order quantity, admin absolute quantity.
- **Outputs:** Best-effort current quantity, sales count, and availability flag.
- **Dependencies:** WordPress post-meta persistence and request serialization assumptions.
- **WordPress coupling:** Complete for the implementation.
- **Security concerns:** Concurrent checkouts can oversell, retries can double-decrement, crashes can split quantity/flag/sales state, and broad admin capability can mutate unrelated products.
- **Good parts:** The compatibility service makes the actual rules and keys testable during extraction.
- **Known problems:** No reservation, compare-and-set, ledger, version, transaction, or complete multi-line/cancel/return symmetry.
- **Recommended AMOS design:** Transactional `InventoryItem` version plus append-only keyed `StockMovement`; reserve during checkout and convert/release exactly once from order events.
- **Classification:** **DO NOT USE**.
