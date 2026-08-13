# P0-F3 — Secrets, Logging & Migration Safety Remediation

## Verdict

**PASS**

Baseline: `148808a3bb68694f7ba0b6f22494b8774e49ca03` on `main`.

P0-F3 was implemented without Prisma schema changes, migrations, dependency changes, database access, row mutation, credential repair execution, key rotation, commit, or push.

## Findings and root causes

| Area | Initial severity | Root cause | Final classification |
| --- | --- | --- | --- |
| App configuration secret boundary | HIGH / P0 BLOCKER | Install/configure accepted arbitrary JSON and wrote it directly to `AppInstallation.configuration`. | Remediated |
| Sensitive-data sanitizer | HIGH / P0 BLOCKER | Exact normalized-key list omitted private/signing/secret key and credential terminology. | Remediated |
| Persisted errors/log payloads | HIGH / P0 BLOCKER | Several processors persisted or logged raw provider error messages, stack objects, payloads, or provider responses. | Remediated for reviewed boundaries |
| Credential repair target validation | HIGH / P0 BLOCKER | The repair utility trusted only a caller-supplied URL rather than the datasource used to construct Prisma. | Remediated |
| `CourierAccount.apiCredentials` | HIGH / DOCUMENTED LEGACY DEBT | The string column predates a dedicated courier credential writer and the shared decryptor supports legacy plaintext reads. | New-write/exposure blocker closed; legacy rows separately gated |
| Webhook endpoint signing secret | HIGH / P0 BLOCKER | Create/update stored plaintext while response and queue boundaries only hid it in transit. | Remediated for new writes; legacy rows separately gated |
| Shipping HTTP / webhook logging | HIGH / P0 BLOCKER | Request/response logging included headers and bodies; shipping webhook logs retained incoming payloads. | Remediated |

## App secret boundary

- `AppRuntimeService.install()` and `configure()` reject recursively detected secret-like keys before opening a Prisma transaction.
- Matching is case-insensitive and separator-insensitive and covers password, secret, token, API/client/webhook/private/signing keys, credentials, bearer/authorization, and certificate private material.
- Ordinary configuration remains supported.
- Opaque reference identifiers such as `apiKeyReferenceId` remain valid; the secret value must be written through `AppSecretReference`.
- `setSecret()` remains the only plaintext App Runtime secret ingress and encrypts before Prisma persistence.
- Existing configuration rows were not inspected or changed. A data review/repair, if required, must be separately approved.

## Sanitizer and persisted-error policy

- `sanitizeSensitiveData()` remains recursive, non-mutating, array-aware, null/primitive-safe, and circular-reference-safe.
- Private/signing/secret key, credential, bearer, and certificate-private variants were added.
- `safePersistedErrorMessage()` provides a bounded, stack-free persisted/logged message and redacts labelled secrets, bearer credentials, URL passwords, common customer email/phone patterns, and labelled delivery PII.
- `normalizePersistedError()` exposes only a safe name/message/status and sanitized metadata shape.
- The reviewed audit, outbox, notification/webhook, integration webhook, workflow, shipping retry/operation, common queue, HTTP exception, Prisma connection, and encryption-failure boundaries now omit raw stacks and sanitize persisted messages/metadata.
- Workflow contexts, state, outputs, and delayed queue state are sanitized before persistence/enqueue.
- Shipping retry queue jobs remain identifiers-only; persisted retry payloads/provider responses are recursively sanitized.

## Credential repair actual-datasource safety

- `PrismaService` captures `DATABASE_URL` when the Prisma client is constructed and exposes it only through an internal accessor. It is never logged or serialized.
- `CredentialMigrationService` validates that authoritative captured datasource first.
- Only PostgreSQL at `localhost:5432/amos_dev`, schema `public`, passes.
- The caller confirmation URL must resolve to the same host, port, database, and schema.
- Missing, malformed, non-PostgreSQL, remote, non-public-schema, and mismatched targets fail before any credential query or write.
- Dry-run classification remains non-mutating; mutating mode still requires explicit `allowWrite`.
- The repair utility was not executed in this batch.

## Courier credential handling

- Repository scanning found no production `CourierAccount` create/update/upsert writer; therefore no current new plaintext write path exists.
- Normal APIs, logs, and queue payloads do not return or carry `apiCredentials`.
- The shipping webhook provider-use boundary loads the exact enabled account, decrypts only immediately before signature verification, and fails closed if parsing/decryption fails.
- The shared versioned decryptor intentionally reads non-`v1:` legacy plaintext for compatibility. Existing courier rows were not classified or migrated. That work remains separately gated.
- No CourierAccount schema change was required.

## Webhook secret at rest

- New generated, caller-supplied, and updated webhook signing secrets are AES-256-GCM encrypted before Prisma persistence using the existing versioned `EncryptionService` format.
- Normal create/list/detail/update results omit both plaintext and ciphertext.
- Queue payloads remain identifiers-only.
- The tenant-scoped notification worker resolves the endpoint and decrypts only at the outbound signing boundary.
- Malformed encrypted values fail safely without disclosing stored data.
- Legacy plaintext remains readable through the existing versioned decryptor only for compatibility; no automatic migration was run.

## Shipping PII logging policy

Allowed HTTP log fields are limited to method, provider host, status, and duration. Request/response bodies, URL paths/query strings, headers, authorization/cookies, customer names, phone numbers, addresses, and emails are omitted.

Shipping webhook persistence uses an allowlist containing only a validated external event identifier and event type. It does not retain the raw payload, signature, tracking number, or customer delivery data. Untrusted identifier strings that do not match the bounded safe format are replaced by `null`/`unknown`.

## Files changed

### Common and Prisma runtime

- `apps/api/src/common/crypto/encryption.service.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`
- `apps/api/src/common/queue/abstractions/base.processor.ts`
- `apps/api/src/common/security/safe-persisted-error.ts`
- `apps/api/src/common/security/safe-persisted-error.spec.ts`
- `apps/api/src/common/security/sensitive-data-sanitizer.ts`
- `apps/api/src/common/security/sensitive-data-sanitizer.spec.ts`
- `apps/api/src/prisma/prisma.service.ts`

### App Runtime, audit, integrations, outbox, and workflows

- `apps/api/src/modules/app-runtime/app-runtime.service.ts`
- `apps/api/src/modules/app-runtime/app-runtime.service.spec.ts`
- `apps/api/src/modules/audit/audit.service.ts`
- `apps/api/src/modules/audit/audit.service.spec.ts`
- `apps/api/src/modules/integrations/services/credential-migration.service.ts`
- `apps/api/src/modules/integrations/services/credential-migration.service.spec.ts`
- `apps/api/src/modules/integrations/services/webhook-manager.service.ts`
- `apps/api/src/modules/outbox/outbox.processor.ts`
- `apps/api/src/modules/outbox/outbox.processor.spec.ts`
- `apps/api/src/modules/workflows/processors/workflow.processor.ts`

### Notifications

- `apps/api/src/modules/notifications/channels/email.channel.ts`
- `apps/api/src/modules/notifications/channels/in-app.channel.ts`
- `apps/api/src/modules/notifications/channels/telegram.channel.ts`
- `apps/api/src/modules/notifications/channels/webhook.channel.ts`
- `apps/api/src/modules/notifications/processors/notification.processor.ts`
- `apps/api/src/modules/notifications/processors/notification.processor.spec.ts`
- `apps/api/src/modules/notifications/services/event-bus.service.ts`
- `apps/api/src/modules/notifications/services/template-engine.service.ts`
- `apps/api/src/modules/notifications/services/webhook-endpoints.service.ts`
- `apps/api/src/modules/notifications/services/webhook-endpoints.service.spec.ts`

### Shipping

- `apps/api/src/modules/shipping/http/shipping-http.client.ts`
- `apps/api/src/modules/shipping/http/shipping-http.client.spec.ts`
- `apps/api/src/modules/shipping/operations/shipping-operation.resolver.ts`
- `apps/api/src/modules/shipping/retry-engine.service.ts`
- `apps/api/src/modules/shipping/retry-engine.service.spec.ts`
- `apps/api/src/modules/shipping/retry-engine.processor.ts`
- `apps/api/src/modules/shipping/retry-engine.processor.spec.ts`
- `apps/api/src/modules/shipping/webhooks/webhook.service.ts`
- `apps/api/src/modules/shipping/webhooks/webhook.service.spec.ts`

This report is the remaining P0-F3 file. The pre-existing untracked `docs/p0/P0-FINAL-REVIEW.md` was not read, edited, or included in P0-F3.

## Validation

- Targeted and expanded safe unit regressions: **31 suites, 163 tests, all PASS**.
- Covered App Runtime, integrations/credential migration, notifications/webhooks, shipping/courier providers, audit, common security, outbox, and workflow-discovered changes.
- Production API build: **PASS** (`npm.cmd run build --workspace=@amos/api`).
- `git diff --check`: **PASS**.
- Static security scans: **PASS** for reviewed P0-F3 boundaries.
- High-confidence changed-file secret-pattern scan: no credential/environment files or generated credentials introduced; matches are expected security code/test terminology only.

## Prisma, migration, and database status

- Prisma schema changed: **NO**.
- Migration created/applied: **NO**.
- Database connected/read/written: **NO**.
- Credential migration/repair executed: **NO**.
- Marketing legacy backfill executed: **NO**.
- Keys rotated: **NO**.

## Separately gated legacy-data work

1. Classify existing `AppInstallation.configuration` rows for historical secret-like values and design an owner-approved extraction to `AppSecretReference` if findings exist.
2. Classify existing `CourierAccount.apiCredentials` rows as encrypted, legacy plaintext, or malformed; migrate only through a separately approved local-first repair workflow.
3. Classify existing `WebhookEndpoint.secret` rows and encrypt legacy plaintext values through a separately approved, idempotent repair with verification and rollback evidence.

No automatic legacy-data repair is safe in this source-only batch.

## Risks and rollback

- Key-name detection is conservative. A newly introduced ordinary configuration field with secret-like terminology may require an explicit opaque-reference naming convention.
- Text redaction is defense in depth; producers must still avoid embedding raw secrets/PII in error messages.
- New webhook rows contain ciphertext. After such rows are created, rollback must preserve the decrypt-at-use reader; reverting only the reader would cause signatures to be generated from ciphertext. A full code rollback therefore requires a compatibility reader or an owner-approved data rollback plan.
- Source rollback before any new encrypted rows exist is a normal code revert. No schema or database rollback is required for this batch itself.

## Final P0-F3 verdict

**PASS** — all seven named P0-F3 blockers are closed for new operations and reviewed runtime boundaries. Historical data classification/migration remains explicitly gated and was not executed.
