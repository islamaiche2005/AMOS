# Batch 1D — Minimal Persisted App Runtime Foundation

## Status

Implementation complete pending owner review. No commit or push has been performed.

The approved migration was applied only to the local development database:

- Target: `localhost:5432 / amos_dev`
- Migration: `20260811124506_p0_batch_1d_minimal_app_runtime`
- Migration status: all 12 migrations applied; database up to date
- Prisma Client: regenerated successfully

## Credential security preflight

The existing `IntegrationCredential` path is classified **VERIFIED_PLAINTEXT_RISK**. The Prisma columns are documented as encrypted, but `CredentialManager.saveCredential()` passes connector-returned access/refresh token values directly to Prisma. `MetaConnector` currently returns mock token values directly. This is existing security debt and was not modified, migrated, or exposed in Batch 1D.

The new `AppSecretReference` path is independent and uses the existing `EncryptionService` (AES-256-GCM). Plaintext enters only `setSecret()`, is encrypted before Prisma persistence, and is never returned by ordinary installation results, logged, audited, or placed in outbox payloads.

## Models and enums

The already-applied additive migration added:

- `AppInstallationStatus`
- `AppHealthStatus`
- `AppDefinition`
- `AppInstallation`
- `AppPermissionGrant`
- `AppSecretReference`
- `AppEventSubscription`

Tenant and Store now expose installation relations. Existing integration models remain unchanged.

## Runtime lifecycle

`AppRuntimeService` supports:

- manifest/definition validation
- tenant-scoped installation
- store-scoped installation
- non-secret configuration
- enable and suspend
- uninstall with `UNINSTALLED` status and `uninstalledAt` retention
- health updates
- permission grant/revoke
- event subscription upsert/delete
- encrypted secret set/get/delete
- eligible-installation resolution for an `AmosEventEnvelope`

Uninstall does not delete installation, permission, secret, or subscription history. Uninstalled installations are excluded from lifecycle mutation and event resolution.

## Tenant/store scope and uniqueness

Every installation operation validates `tenantId`. Store-scoped operations additionally require the store to belong to the tenant. No first-store fallback exists.

Active installation uniqueness is enforced inside the installation transaction:

- tenant scope: `tenantId + appDefinitionId + storeId = null`
- store scope: `tenantId + storeId + appDefinitionId`
- `UNINSTALLED` rows do not block reinstall

The database schema retains the approved indexes; the application transaction is authoritative for the nullable-store invariant.

## Permissions

Permissions are explicit strings, unique per installation, and support revocation timestamps. Wildcard permission `*` is rejected. No implicit full-store access or marketplace permission UI was added.

## Secrets

`setSecret()` encrypts before calling Prisma. The Prisma mock receives ciphertext only. Normal installation/configuration results contain no secret fields. `getSecret()` is a narrow internal method and decrypts only after scope validation. Secrets are not included in audit metadata or `OutboxEvent` payloads.

## Outbox → App Runtime boundary

The Batch 1C outbox remains the durable source. `resolveEligibleInstallations()` performs only internal resolution:

`AmosEventEnvelope → tenant/store scope → enabled subscription → enabled installation`

It does not send HTTP requests, invoke providers, load arbitrary code, or execute third-party apps. `IntegrationConnector`, `IntegrationCredential`, `ConnectorRegistry`, `IConnector`, workflows, queues, and Batch 1C outbox processing coexist unchanged.

## Tests and build

Focused verification:

- App Runtime suite: 7 tests passed
- Batch 1B operational transition suite: passed
- Batch 1C OutboxService and OutboxProcessor suites: passed
- Shipping manager and provider registry suites: 8 tests passed
- Combined targeted total: **32 tests passed**
- Production API build: passed

Coverage includes installation scopes, duplicate active installations, uninstall/reinstall, cross-tenant/store rejection, lifecycle and health, permission and subscription behavior, enabled-event resolution, disabled/uninstalled exclusion, ciphertext-only persistence, plaintext exclusion from ordinary results, and transaction failure propagation.

## Known limitations

- No public App Runtime controller or marketplace UI was added.
- No OAuth, billing, external webhook delivery, provider implementation, DHD, or arbitrary code execution was added.
- Legacy `IntegrationCredential` encryption debt remains deferred and explicitly outside Batch 1D.
- Active-installation uniqueness is application-transaction enforced; a PostgreSQL partial unique index remains a future migration-review option.

## Rollback strategy

Before production use, roll back by deploying the prior application version and disabling App Runtime consumers. The additive tables can be retained for audit/history. No destructive rollback or production rollback was performed in this batch.
