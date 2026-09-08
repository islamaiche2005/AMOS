# Performance and internationalization

**Review state: FINAL R7 SOURCE, STATIC, AND BROWSER REVIEW COMPLETE.** Sources: `inc/performance/*`, `inc/class-theme-assets.php`, `inc/dz-i18n.php`, `inc/i18n/{ar,fr,en}.php`, `functions-core.php`, and the R3/R4/R7 validation evidence.

## T23 — Asset and cache policy

- **Name:** Context-aware assets, cache headers, and LCP hints.
- **EcomFlow source:** `inc/performance/class-assets.php`, `class-cache.php`, `class-optimizer.php`, canonical asset facade, and procedural compatibility hooks.
- **Current behavior:** Enqueues page-specific CSS/JS, versions local files, defers selected scripts, preloads likely LCP media/fonts, lazy-loads images, and sets public/no-store cache headers by context.
- **Inputs:** Route/template context, asset dependency graph, user/session state, media priority, file modification time.
- **Outputs:** Asset tags, preload/resource hints, loading attributes, and cache headers.
- **Dependencies:** WordPress enqueue/render hooks, templates, CDN/font origins, web server/cache layer.
- **WordPress coupling:** High in implementation.
- **Security concerns:** Never publicly cache personalized/capability pages; preserve CSP/SRI strategy; avoid writing `.htaccess` at runtime.
- **Good parts:** Route-scoped loading, stable dependencies, local versioning, explicit LCP priority, and no-store decisions are reusable policies.
- **Known problems:** Procedural/class implementations overlap, blanket deferral/lazy rules can regress behavior, and multiple cache authorities may conflict.
- **Recommended AMOS design:** Build-generated asset manifest, route-owned bundles, measured critical resources, explicit cache matrix, and CDN/server configuration outside request handlers.
- **Classification:** **ADAPT**.

## T24 — Translation-key catalog

- **Name:** Arabic/French/English translation keys and RTL direction rules.
- **EcomFlow source:** `inc/dz-i18n.php`, `inc/i18n/ar.php`, `fr.php`, `en.php`, and template calls to `dz_t`/variation/status helpers.
- **Current behavior:** Loads PHP arrays by selected language, caches them per request, falls back to Arabic/key text, exposes JSON to scripts, and derives RTL/LTR direction.
- **Inputs:** Locale/store-language setting, translation key, optional formatted values, status/variation display text.
- **Outputs:** Localized server/client string and direction.
- **Dependencies:** WordPress options/cookies/user context and PHP translation files.
- **WordPress coupling:** Medium; catalog content is portable after review.
- **Security concerns:** Escape by output context, avoid translating raw log/HTML fragments, and do not trust locale cookies for authorization or data scope.
- **Good parts:** Stable keys, three-language coverage, Arabic fallback, and direction handling offer a useful migration glossary.
- **Known problems:** Keys and embedded UI/business wording are large and partially duplicated; completeness and placeholder parity were not validated in R5.
- **Recommended AMOS design:** ICU message catalogs with schema-checked placeholders, locale negotiation, typed status labels, extraction tooling, and translator provenance.
- **Classification:** **ADAPT**.

## Final catalog and delivery findings

- Arabic defines 1,660 entries (1,653 unique), French 1,621 (1,613 unique), and English 1,632 (1,625 unique). Against the union, French lacks 40 keys and English lacks 28; Arabic lacks none. Duplicate definitions exist in every catalog (7 Arabic, 8 French, 7 English). Placeholder semantic parity and exhaustive hard-coded-string extraction remain **UNKNOWN** until an ICU migration tool validates them.
- R7 runtime proved route assets and `base.css` returned HTTP 200, no deleted R3 asset was requested, no browser-console error was observed, and desktop/mobile critical pages rendered without horizontal overflow. This is a smoke/render result, not measured Core Web Vitals.
- Authorized thank-you responses were private/no-store and noindex/no-referrer. A full cache/CDN matrix outside the disposable Apache runtime remains **UNKNOWN**.
- Local versions are derived from `filemtime()` with a safe theme-version fallback; no request-time `time()` cache buster remains in the validated R3 paths.
