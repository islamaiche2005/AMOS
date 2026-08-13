# AMOS P0 Final Review — Post-Remediation Closure Audit

Review date: 2026-08-13

## Final verdict

**PASS — P0 MAY CLOSE**

All original HIGH P0 blockers were re-verified in current production code after the P0-F1A, P0-F1, P0-F2, and P0-F3 remediations. No new CRITICAL or HIGH P0 blocker was verified. The maintained P0 regression set passes, the production API build passes, Prisma validates, and the confirmed local development database reports all 13 migrations applied with no pending migration.

This audit did not start P1, repair historical credentials, backfill legacy marketing ownership, modify database rows, create or apply migrations, commit, or push.

## Baseline and Git state

- Branch: `main`
- HEAD: `215e78d520704a849a137f2cc0ccf4fa314ee10b`
- `origin/main`: `215e78d520704a849a137f2cc0ccf4fa314ee10b`
- Synchronization: local `main` equals `origin/main`
- Tracked working tree at review start: clean
- Review artifact at review start: untracked `docs/p0/P0-FINAL-REVIEW.md`
- Local infrastructure started for the required read-only migration-status check: the official `postgres` and `redis` Compose services only; both healthy

## Remediation commits reviewed

| Remediation | Commit | Scope re-verified |
| --- | --- | --- |
| P0-F1A Meta tenant isolation | `a2e84e6` | Nullable tenant ownership, tenant-qualified identities and hierarchy keys, Meta writes/reads, legacy NULL isolation |
| P0-F1 data correctness and tenant isolation | `ffdfbf1` | Return inventory safety, notification ownership, shipping scope, finance ownership |
| P0-F2 state machines and concurrency | `148808a` | Shipment matrix and compatibility writes, Outbox lease/attempts, App Runtime concurrency and exact store scope |
| P0-F3 secrets, logging, and migration safety | `215e78d` | Recursive sanitizer, safe persisted errors, App configuration guard, credential repair target, webhook encryption, queue/log boundaries |

## Modules reviewed

- Orders and legacy inventory reservation/release compatibility
- Operational confirmation, fulfillment, return, COD, and shipment transitions
- Shipment service, provider sync/manual updates, retries, scope resolution, companies, and webhooks
- Durable Outbox writer, envelope, claiming, retry, dead-letter, and error persistence
- App Runtime definitions, installations, lifecycle, permissions, subscriptions, secrets, and event resolution
- Integration credential crypto/manager/repair utility, controllers, connector registry, Meta connector, and profit reads
- Marketing schema, persistence, analytics, and the P0-F1A migration
- Notifications, user ownership, webhook endpoints, delivery jobs, and processors
- Finance advertising-cost ownership
- Audit, workflow, queue, HTTP error, encryption, sanitizer, environment, and outbound URL boundaries

## Original 11 blockers

| Blocker | Previous severity | Remediation | Verification evidence | Verdict |
| --- | --- | --- | --- | --- |
| A — Return inventory | HIGH | Removed sellable inventory restoration from legacy `Order.status = RETURNED`; retained cancellation release; canonical return receipt/inspection/disposition does not mutate inventory directly. | `orders.service.ts` only sets `returnedAt` for RETURNED. Return transition matrix requires `RECEIVED -> INSPECTED -> RESTOCKED/DAMAGED/CLOSED`; tests prove receipt, inspection, and damaged/restocked disposition do not bypass inventory services. | **FIXED** |
| B — Shipment state machine | HIGH | Added explicit `SHIPMENT_TRANSITIONS`, canonical/legacy atomic projection, CAS concurrency guard, and routed manual, sync, and retry success paths through the transition service. | Invalid backward moves and terminal reopening fail; equal canonical state is idempotent; provider raw status remains separate; all production canonical status mutations were traced. Shipment creation initializes legacy and canonical status consistently. | **FIXED** |
| C — Outbox processing/attempts | HIGH | Added a five-minute PROCESSING lease, stale reclaim, guarded claims/completion, and corrected post-claim attempt semantics. | Fresh PROCESSING rows cannot be reclaimed; stale rows can; claim increments once; `maxAttempts = 5` permits five real dispatch calls; a failed fifth attempt or expired final lease becomes `DEAD_LETTER`. | **FIXED** |
| D — App installation concurrency | HIGH | Runs active-install check/create in a PostgreSQL Serializable transaction and maps Prisma serialization conflicts to deterministic application conflicts. | Scope predicate includes tenant, app definition, exact nullable store, and excludes UNINSTALLED history. Tests cover concurrent conflict mapping, uninstall retention, and reinstall. | **FIXED** |
| E — App Runtime store scope | HIGH | Normalized omitted `storeId` to `storeId: null` in all scoped installation operations. | Tenant-wide calls cannot select store installs; store calls require the exact store; tenant/store checks precede lifecycle, permission, subscription, and secret operations; event resolution returns tenant-wide plus only the event's exact store. | **FIXED** |
| F — App configuration secret storage | HIGH | Added recursive sensitive-key detection at definition/install/configure boundaries while allowing opaque reference identifiers. | Nested token/password/private/signing/client/webhook secret keys are rejected before Prisma. Normal non-secret configuration and `*ReferenceId` values remain supported. Plaintext secrets enter only `setSecret`, which encrypts before `AppSecretReference` persistence. | **FIXED** |
| G — Notification ownership | HIGH | Replaced ID-only read mutation with tenant/user-scoped `updateMany` plus a scoped read in one transaction; bulk mutation remains tenant/user scoped. | Wrong-user and wrong-tenant IDs produce not found; ID knowledge alone cannot mutate another user's notification. | **FIXED** |
| H — Shipping store/warehouse scope | HIGH | Requires explicit store for company creation and uses the order's assigned warehouse, validated by tenant, store, active, and non-deleted state. | No `stores[0]`, `warehouses[0]`, `.at(0)`, or find-many-first fallback remains in affected production paths. Missing/unowned scope fails closed. | **FIXED** |
| I — Finance advertising cost isolation | HIGH | Resolves and mutates `OrderFinancial` through its tenant-owned order inside a transaction. | Initial lookup, guarded update, and result lookup all require `order: { tenantId }`; cross-tenant record ID knowledge cannot mutate the record. | **FIXED** |
| J — Meta marketing tenant isolation | HIGH | Added nullable tenant ownership, tenant-qualified provider identities, composite tenant hierarchy FKs, tenant-scoped Meta upserts and reads. | Campaign/ad set/ad/spend writes carry tenant ID; two tenants may use the same Meta IDs without collision; hierarchy FKs enforce matching ownership; tenant reads exclude NULL rows. Migration `20260812100000_p0_f1a_meta_tenant_isolation` is present and applied on local `amos_dev`; its SQL contains no backfill DML. | **FIXED** |
| K — Secret/log/migration safety | HIGH | Expanded sanitizer coverage; introduced bounded safe persisted error handling; bound credential repair checks to Prisma's configured datasource; encrypted new webhook secrets; removed shipping request body/header logging. | Private/signing/client/webhook keys, credentials, bearer/auth/cookie fields are covered; Outbox/audit/workflow/queue/retry/delivery errors are sanitized; caller target must match the captured Prisma datasource and localhost gate; new webhook secrets encrypt before Prisma and decrypt only at signing; high-confidence repository secret scan found no credential/private-key material. | **FIXED** |

## Tenant isolation audit

Focused scans covered raw-ID lookups and mutations, `findFirst`/`findUnique`, first-record fallbacks, provider IDs, relation ownership, and optional store behavior in the modules changed during P0.

- Verified tenant/store predicates on operational state and shipment transitions.
- Verified notification single/bulk ownership and webhook delivery ownership.
- Verified finance advertising-cost lookup/update/result ownership.
- Verified App Runtime exact nullable store semantics across lifecycle, permissions, subscriptions, and secrets.
- Verified shipping company store ownership and order-assigned warehouse ownership.
- Verified Meta upserts use tenant-qualified compound identities and tenant-owned hierarchy relations.
- ID-only mutations that remain in reviewed services occur only after a scoped ownership lookup in the same service/transaction, or target global registry data such as provider definitions.
- No verified cross-tenant or cross-store production path remains among the original blockers.

Tenant isolation pass gate: **PASS**.

## Security audit

- New IntegrationCredential access/refresh token writes encrypt before Prisma; refresh/update uses the same boundary; decryption is limited to connector-use conversion; normal views omit token values.
- No secret is placed into durable Outbox payloads by the reviewed transition writers; generic Outbox persistence recursively sanitizes payloads.
- Queue/workflow/retry persistence boundaries sanitize payloads and bounded errors. Notification webhook jobs contain delivery identifiers; the encrypted endpoint secret is fetched and decrypted only inside the processor for signing.
- Registered integration and shipping webhook verifiers fail closed until an official provider scheme exists. Shipping webhook account resolution is explicit and scoped; no first-account fallback exists.
- New webhook endpoint secrets are encrypted before persistence and omitted from normal API and audit results.
- Shipping HTTP logging records method, provider host, status, and duration only; it does not persist request headers, bodies, customer names, phones, or full addresses.
- Credential repair checks the datasource captured by the constructed Prisma service, requires an exactly matching caller confirmation, restricts it to `localhost:5432/amos_dev?schema=public`, and still requires explicit write approval. The utility was not executed.
- High-confidence private-key/API-token scan returned no matching tracked files. Only the expected environment example is tracked; no credential was introduced by the review.

Batch 1E/P0-F3 security pass gate: **PASS**.

## Prisma and migration state

- Schema: `packages/database/prisma/schema.prisma`
- `prisma validate`: **PASS**
- Confirmed datasource: PostgreSQL `localhost:5432`, database `amos_dev`, schema `public`
- `prisma migrate status`: **PASS**
- Migrations found: **13**
- Status: **Database schema is up to date**
- Pending migrations: **0**
- Supported status check drift indication: **none**
- P0-F1A migration applied locally: **YES**
- Marketing backfill/manual ownership update performed by this review: **NO**
- Migration created or applied by this review: **NO**

The P0-F1A migration adds nullable `tenantId` columns and tenant-aware keys/FKs. It contains no `UPDATE`, `DELETE`, `TRUNCATE`, or ownership backfill, so legacy NULL-tenant rows remain unowned and isolated from tenant-qualified runtime reads.

## Test inventory and results

The review first enumerated the maintained unit specs under the relevant modules, then ran 36 explicit safe Jest specifications covering orders, operational states, Outbox, App Runtime, integrations, Meta/marketing, notifications, shipping, finance, audit, crypto, environment validation, sanitizer, outbound URL policy, and safe error persistence. No E2E or reset command was run.

- Test suites: **36 passed / 36 total; 0 failed**
- Tests: **205 passed / 205 total; 0 failed**
- Snapshots: **0**
- OrdersService and return inventory safety: **PASS**
- Shipment matrix/legacy status routing: **PASS**
- Outbox lease/retry/attempt/dead-letter: **PASS**
- App Runtime concurrency/scope/config secrets: **PASS**
- Meta and finance tenant isolation: **PASS**
- Notification ownership and webhook security: **PASS**
- Shipping scope, provider registry/manager, retries, HTTP logging, and webhooks: **PASS**
- Credential crypto/manager/repair target, sanitizer, URL policy, and persisted errors: **PASS**

## Production build

`npm.cmd run build --workspace=@amos/api`: **PASS**

## Legacy and deferred risks

| Risk | Classification | Closure rationale and gate |
| --- | --- | --- |
| Historical plaintext IntegrationCredential rows | **SEPARATELY GATED LEGACY REPAIR** | New runtime writes are encrypted and reads are narrow. Historical values were not inspected or repaired. Any repair requires a separately owner-approved dry run and write run. |
| Historical App configuration containing secret-like data | **SEPARATELY GATED LEGACY REPAIR** | New install/configure writes reject recursive secret keys. Historical JSON must be inventoried and migrated through AppSecretReference under a separate data-repair gate. |
| Historical CourierAccount credential values | **SEPARATELY GATED LEGACY REPAIR** | No new plaintext write path was found in the API. Existing values may rely on the compatibility decrypt path and need separately reviewed rotation/migration. |
| Historical webhook endpoint secrets | **SEPARATELY GATED LEGACY REPAIR** | New create/update writes encrypt. Existing plaintext-compatible values require separately gated rotation; normal APIs and queues do not expose them. |
| Legacy Meta rows with `tenantId = NULL` | **SEPARATELY GATED LEGACY REPAIR** | Runtime tenant reads cannot adopt them. Ownership cannot be inferred safely; any backfill requires explicit owner mapping and review. |
| DNS rebinding residual limitation | **P1+** | Syntax/IP/credential URL policy is active. Resolution pinning belongs to the external delivery transport hardening planned before arbitrary third-party delivery. |
| Fixed five-minute Outbox processing lease | **ACCEPTED DOCUMENTED DEBT** | Correct stale recovery and concurrency protection exist. Dynamic lease renewal/tuning is an operational enhancement, not a current correctness blocker. |
| Older shipment vocabulary consolidation | **P1+** | Canonical writes are now validated and legacy/canonical status is projected consistently. Broader vocabulary cleanup can occur without reopening the P0 safety gate. |
| Invalid shipping webhook log may suppress a later retry with the same correlation | **P1+** | Known idempotency-policy limitation; registered provider verification currently fails closed and external provider enablement remains deferred. |

## Remaining findings

- Remaining CRITICAL findings: **0**
- Remaining HIGH findings: **0**
- Remaining P0 blockers: **0**

Separately gated historical data risks above are not silently accepted as repaired; they are excluded from runtime closure only because all new/current write and read boundaries fail closed or use protected persistence, and the owner explicitly prohibited repair/backfill during this audit.

## Git integrity

- Baseline branch/remote synchronization: **PASS**
- Unexpected tracked source changes from review: **none**
- Prisma schema/migration changes from review: **none**
- `git diff --check`: recorded after report update
- Intended review-only working-tree artifact: `docs/p0/P0-FINAL-REVIEW.md`
- Commit performed: **NO**
- Push performed: **NO**

## Closure decision

The 11 original blockers are FIXED, tenant isolation and Batch 1E/P0-F3 security gates hold, all maintained P0 regressions pass, the production build passes, Prisma validates, and the confirmed local migration state is healthy.

**PASS — P0 MAY CLOSE**
