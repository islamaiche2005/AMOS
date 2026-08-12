# Batch 1E — P0 Security Hardening

## Status

Implementation complete pending owner review. No commit or push has been performed. No Prisma schema, migration, or database row was changed.

Baseline: `main` at `09454417d73e8759afad94a1ce6b8ec953dc6163`.

## Original confirmed findings

- **CRITICAL:** `IntegrationCredential.accessToken` and `refreshToken` were written to Prisma without encryption.
- **CRITICAL:** integration authentication could return token-bearing Prisma credential records.
- **CRITICAL:** registered webhook providers contained unconditional or placeholder signature acceptance.
- **CRITICAL:** shipping webhook processing selected the first provider account and could infer the wrong tenant.
- **HIGH:** credential update/delete accepted credential IDs without tenant ownership.
- **HIGH:** full Prisma credential records crossed connector interfaces.
- **HIGH:** webhook endpoint secrets were returned by normal APIs and copied into persisted Redis jobs.
- **HIGH:** user-configured outbound webhook URLs lacked an SSRF boundary.
- **HIGH:** `ENCRYPTION_KEY` was not validated by startup environment validation.

## Stage 1 — Credential security boundary

### New writes

`CredentialCryptoService` classifies values as `PLAINTEXT`, `ENCRYPTED`, or `MALFORMED_ENCRYPTED`. New access and refresh token writes pass through `protect()` before Prisma. Valid `v1:` AES-256-GCM ciphertext is preserved; malformed versioned values fail closed; plaintext is encrypted.

`CredentialManager.saveCredential()` returns only `SafeCredentialView`. Token and ciphertext fields are absent from normal responses.

### Narrow internal use boundary

Connector interfaces now use narrow authentication, credential-use, refresh-result, and safe-response types rather than Prisma `IntegrationCredential`. Persisted values are decrypted only by `CredentialManager` immediately before internal connector use. Legacy plaintext remains readable only through this transitional internal boundary.

### Tenant isolation and refresh

Credential read, update, refresh, and delete require `tenantId`. Ownership is verified through both the credential and its connector. Refresh results are treated as plaintext-sensitive input and encrypted before a tenant-scoped update. Connector sync errors are stored/logged generically rather than serializing provider errors that may contain credentials.

### Environment validation

`ENCRYPTION_KEY` is now required at startup and must satisfy the same 32-byte material rules used by `EncryptionService`: 64 hexadecimal characters, 44 base64 characters decoding to 32 bytes, or an exact 32-byte raw string. The key is never printed.

## Legacy credential repair utility

`CredentialMigrationService` is separately callable and was **not executed**. It provides:

- explicit `localhost:5432/amos_dev` target enforcement,
- dry-run mode,
- bounded batches of 1–500 rows,
- plaintext/encrypted/malformed classification,
- no double encryption,
- tenant-scoped writes,
- post-write ciphertext verification,
- idempotent repeated runs,
- counts-only summaries without credential values,
- explicit write approval separate from dry-run.

Existing plaintext rows remain unchanged until the owner separately approves a local dry run and later data repair.

## Stage 2 — Webhook, queue, and tenant hardening

### Fail-closed signature policy

Meta and every registered shipping provider now reject webhook signatures unless an official, trusted verification contract exists. Mock, DHD, EMS, Ecotrack, Maystro, Noest, Yalidine, and ZR Express webhook verification currently fail closed. No provider-specific algorithm was invented.

### Deterministic shipping webhook scope

Shipping callbacks require both `x-amos-courier-account-id` and `x-signature`. Processing resolves exactly one enabled courier account whose provider code matches the route. Missing or unresolved scope fails closed. `accounts[0]` was removed. Shipment lookup includes the resolved account tenant. Webhook signatures are not persisted; logged payloads pass through sensitive-data sanitization.

### Webhook endpoint secrets and Redis

Normal webhook endpoint create/list/detail/update results omit `secret`. Audit records receive secret-free endpoint views. BullMQ webhook jobs contain delivery/tenant/event identifiers, not endpoint secrets or event payload credentials. The notification worker resolves the endpoint and secret internally at execution time after tenant validation.

### Security-boundary sanitization

A reusable non-mutating recursive sanitizer handles nested objects, arrays, dates, JSON-capable values, cycles, key case, and separator variants. It protects access/refresh tokens, authorization, API keys/secrets, generic tokens/secrets, passwords, cookies/set-cookie, OTP, and CSRF tokens.

It is applied at audit, ephemeral event persistence, durable outbox persistence, generic queue dispatch, workflow event queueing, and notification queue boundaries.

### SSRF policy

User-configurable outbound webhook URLs must use HTTP or HTTPS, contain no embedded credentials, and use a public-looking host. Direct localhost, loopback, link-local, private, carrier-grade NAT, benchmarking, multicast/reserved, IPv4-mapped private IPv6, unique-local IPv6, link-local IPv6, and obvious local/internal hostnames are rejected. The policy is applied when endpoints are configured and again before delivery.

Residual risk: DNS is not pinned between validation and connection. A public hostname could theoretically rebind to a private address after validation. Full rebinding protection requires a resolver/connection layer that validates and pins all resolved addresses; it remains deferred and must be addressed before treating arbitrary outbound webhook delivery as fully hardened.

## Coexistence and deferred work

Batch 1E preserves `IntegrationConnector`, connector registry behavior, App Runtime, workflows, BullMQ, Batch 1C Outbox, operational transitions, and existing shipping abstractions. It adds no provider, DHD implementation, OAuth, checkout/frontend work, P1 work, or external API call.

Remaining security debt:

- Existing plaintext `IntegrationCredential` rows remain until separately gated repair.
- Existing `CourierAccount.apiCredentials` may rely on legacy plaintext fallback and needs a separately reviewed at-rest migration.
- Webhook endpoint signing secrets remain plaintext at rest, although no longer exposed through APIs or Redis jobs.
- `ShippingHttpClient` request logging is enabled by several providers and masks credential-like keys, but can still log customer delivery PII (name, phone, and address). This is a HIGH privacy debt to disable or structurally redact before external production integrations are enabled.
- All unsupported incoming provider webhook delivery is intentionally unavailable until official signature contracts exist.
- DNS rebinding protection remains incomplete.
- CSRF still reuses `JWT_SECRET`, as previously documented.

## Verification

- Focused Batch 1E security set: 13 suites / 41 tests passed.
- Full targeted regression set: 25 suites / **99 tests passed**.
- Covered integrations, credential crypto/manager/migration, integration auth response, integration webhooks, notification webhooks, outbound URL policy, sanitizer/audit, environment/encryption, all shipping provider verifier paths and provider regressions, shipping webhook service, shipping manager/registry, App Runtime, Outbox, and operational transitions.
- Production API build: passed.
- Prisma/schema changes: none.
- Database rows modified: none.
- Legacy credential repair utility executed: no.

## Rollback

No schema or data rollback is needed. Application changes can be reverted to the Batch 1D checkpoint, but doing so would restore the known credential and webhook vulnerabilities and must not be used while external integrations are enabled. The separately gated repair utility has not run, so there are no credential-row changes to reverse.
