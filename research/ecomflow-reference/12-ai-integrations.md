# AI integrations

**Review state: FINAL R7 SOURCE AND INTERCEPTED-TRANSPORT REVIEW COMPLETE.** Sources: `inc/ai-api.php`, `inc/admin-ai-generator.php`, `inc/page-ai-generator.php`, and integration settings. No production model/provider was called.

## T22 — Authorized AI connector boundary

- **Name:** Tenant-scoped, auditable structured AI connector.
- **EcomFlow source:** `EcomFlow_AI_API`, admin/page generators, server-credit/config endpoints, and stored integration settings.
- **Current behavior:** Administrators select OpenAI, Anthropic, Google Gemini, Groq, Mistral, Cohere, Together, OpenRouter, or a configured EcomFlow server path for text/product content; image URLs or data may be ingested into WordPress media.
- **Inputs:** provider/model/key, product/prompt/language context, generation options, optional returned image URL/data.
- **Outputs:** generated text/content, usage/error result, and optional attachment/product content.
- **Dependencies:** WordPress HTTP/media APIs, provider REST endpoints, stored keys/credits, admin AJAX/nonces.
- **WordPress coupling:** High around permissions/settings/media; provider adapter concepts are portable.
- **Security:** Secrets must be encrypted and redacted; URLs must be HTTPS and SSRF-safe; permissions/tool scopes must be tenant/object specific; output must be schema validated/sanitized; prompt/input/output/tool decisions require audit and retention policy.
- **Strengths:** Central provider switch, bounded HTTP layer, language/product context, and a single generation surface are reusable concepts.
- **Problems:** Provider contracts/model names/credit semantics age quickly; arbitrary safe HTTPS hosts are still broader than an allowlist; generated HTML/media needs stronger schema/provenance; no durable audit/cost/cancellation ledger was proven.
- **AMOS recommendation:** connector registry with per-tenant secret vault references, provider host allowlists, structured schemas, explicit tools/authorization, policy filters, token/cost accounting, job cancellation, immutable audit events, and human review.
- **Classification:** **REWRITE**.

## Endpoints, data, and R7 transport containment

Provider requests send the selected prompt and product/language context to the configured provider. OpenAI-compatible formats are used for OpenAI, Groq, Mistral, Together, and OpenRouter; Anthropic, Gemini, and Cohere have provider-specific payloads. The EcomFlow server path also retrieves configuration/credits. Exact current vendor schemas, model availability, retention policies, pricing, and credit/licensing contract are **UNKNOWN** until checked against official provider documentation.

R7 routes all production AI HTTP through one safe request helper: HTTPS plus `wp_http_validate_url`, TLS verification, unsafe-URL rejection, at most three redirects, and bounded timeouts. Remote image/download paths require safe HTTPS and bounded size/time. Gemini uses `X-Goog-Api-Key` rather than a query-string key. OpenRouter raw bodies/URLs/model details are no longer returned in public errors. Intercepted no-network tests proved HTTP rejection, HTTPS request flags, and absence of the Gemini key from the URL. A provider-specific hostname allowlist is still POST-R7 hardening.

Admin generation surfaces are capability/nonce controlled in their controllers. A complete object-level authorization matrix, prompt-injection policy, structured-output schema for every action, image license/provenance contract, retry/cancellation semantics, and provider data-retention agreement remain **UNKNOWN** and must be defined before AMOS adoption.
