# DECISIONS.md — Architecture Decision Records

> This document records the key architectural and technical decisions made in the AMOS project.
> Each entry captures the context, the decision, and the rationale based on evidence in the codebase.

---

## ADR-001: Turborepo Monorepo with npm Workspaces

**Date**: Project inception  
**Status**: Accepted  
**Context**: AMOS consists of a backend API, a frontend dashboard, a database package, and shared libraries. These components need to share types, constants, and configuration.  
**Decision**: Use Turborepo with npm workspaces to manage a monorepo with 3 workspace categories: `apps/*` (api, web), `packages/*` (database, shared, config).  
**Rationale**: Turborepo provides build caching, parallel execution, and dependency-aware task orchestration. npm workspaces avoid the complexity of yarn/pnpm while providing native workspace linking. The monorepo ensures type safety across frontend and backend by sharing the `@amos/shared` package.  
**Evidence**: `turbo.json`, `package.json` (workspaces field), workspace `package.json` files referencing `@amos/database: "*"`, `@amos/shared: "*"`.

---

## ADR-002: NestJS for Backend Framework

**Date**: Project inception  
**Status**: Accepted  
**Context**: The backend needs modular architecture, dependency injection, middleware pipelines, guard chains, and TypeScript-first development.  
**Decision**: Use NestJS 10 as the backend framework.  
**Rationale**: NestJS provides opinionated module architecture, built-in support for guards/interceptors/filters/pipes, Passport.js integration for auth, Swagger generation, and a mature ecosystem. The modular structure maps naturally to AMOS's 27 domain modules.  
**Evidence**: `apps/api/package.json`, `apps/api/src/app.module.ts` with 27 module imports, 6 global guard providers.

---

## ADR-003: Next.js 14 App Router for Frontend

**Date**: Project inception  
**Status**: Accepted  
**Context**: The admin dashboard needs server-side rendering capabilities, a file-based routing system, and React Server Components for performance.  
**Decision**: Use Next.js 14 with the App Router.  
**Rationale**: App Router enables Server Components by default (reducing client-side JavaScript), provides nested layouts, and supports route groups like `(auth)` for authentication pages. The `apps/web/src/app/dashboard/` structure leverages nested layouts with `layout.tsx` providing the dashboard shell.  
**Evidence**: `apps/web/package.json` (`next: "^14.2.0"`), `apps/web/src/app/` directory structure, `layout.tsx` files at multiple levels.

---

## ADR-004: Shared Database with Row-Level Tenant Isolation

**Date**: Project inception  
**Status**: Accepted  
**Context**: AMOS is multi-tenant. The three main strategies are: database-per-tenant, schema-per-tenant, or shared database with row-level isolation.  
**Decision**: Use a single shared PostgreSQL database with `tenantId` columns on all tenant-scoped tables for row-level isolation.  
**Rationale**: At AMOS's current scale, database-per-tenant adds operational complexity without proportional benefit. Row-level isolation with proper indexing (`@@index([tenantId, ...])`) provides data safety while keeping infrastructure simple. The trade-off is accepted: cross-tenant queries require careful service-layer discipline, enforced by `TenantGuard` and `ContextService`.  
**Consequences**: Every tenant-scoped query MUST filter by `tenantId`. The `ContextService` (nestjs-cls) propagates tenant context per-request. Background jobs use `JobEnvelope<T>` to carry tenant context.  
**Evidence**: `tenantId` column present on all tenant-scoped models in `schema.prisma`, `TenantGuard` in guard pipeline, `ContextService` in `common/context/`, `BaseProcessor<T>.restoreFromEnvelope()`.

---

## ADR-005: Prisma ORM for Database Access

**Date**: Project inception  
**Status**: Accepted  
**Context**: The project needs a type-safe database access layer that generates TypeScript types from the schema.  
**Decision**: Use Prisma ORM with PostgreSQL.  
**Rationale**: Prisma provides auto-generated TypeScript types from `schema.prisma`, type-safe queries, migrations management, and a visual studio tool. The generated `PrismaClient` is exported from `@amos/database` as a singleton for use across the API.  
**Trade-off**: Prisma's query builder is less flexible than raw SQL for complex aggregations (seen in `analytics.service.ts` where raw aggregation queries are used). Some modules use `(this.prisma as any)['model']` for dynamic access, which is recognized as tech debt.  
**Evidence**: `packages/database/prisma/schema.prisma` (3,609 lines), `packages/database/src/index.ts` (singleton export), 9 migrations in `prisma/migrations/`.

---

## ADR-006: JWT Authentication with HttpOnly Cookies

**Date**: Phase 2  
**Status**: Accepted  
**Context**: The API needs authentication that is secure against XSS and CSRF attacks, supports multi-device sessions, and works with a separate frontend origin.  
**Decision**: Use dual JWT tokens (access: 15m, refresh: 7d) stored in HttpOnly cookies (`amos-access-token`, `amos-refresh-token`). Add HMAC SHA-256 CSRF protection via `x-csrf-token` header.  
**Rationale**: HttpOnly cookies prevent XSS token theft (unlike localStorage). Short-lived access tokens limit exposure. Refresh tokens enable seamless session renewal. CSRF tokens prevent cross-origin request forgery. The `CsrfGuard` is the second guard in the pipeline, immediately after `AuthGuard`.  
**Trade-off**: CSRF uses `JWT_SECRET` as the HMAC key rather than a dedicated CSRF secret — this is a known simplification.  
**Evidence**: `auth.module.ts`, `auth.service.ts`, `CsrfGuard` in `common/guards/csrf.guard.ts`, cookie parser setup in `main.ts`, `.env.example` (`JWT_ACCESS_EXPIRATION=15m`, `JWT_REFRESH_EXPIRATION=7d`).

---

## ADR-007: 6-Layer Global Guard Pipeline

**Date**: Phase 2  
**Status**: Accepted  
**Context**: The API needs layered security that enforces authentication, CSRF protection, tenant isolation, and fine-grained authorization on every request.  
**Decision**: Register 6 global guards via `APP_GUARD` in `app.module.ts`, executed in order: AuthGuard → CsrfGuard → TenantGuard → RoleGuard → PermissionGuard → StoreAccessGuard.  
**Rationale**: Global guards ensure no endpoint accidentally skips security checks. The order matters: authentication must happen before tenant resolution, which must happen before authorization. The `@Public()` decorator bypasses AuthGuard, and `@CsrfExempt()` bypasses CsrfGuard for routes like webhooks.  
**Evidence**: `app.module.ts` providers array (lines 116–121), guard files in `common/guards/`, decorator files in `common/decorators/`.

---

## ADR-008: BullMQ for Asynchronous Job Processing

**Date**: Phase 2  
**Status**: Accepted  
**Context**: Several operations should not block HTTP responses: sending notifications, processing payments, executing workflows, delivery retry logic, and customer stats recalculation.  
**Decision**: Use BullMQ (backed by Redis) for async job queues. Provide abstract base classes `BaseQueueService<T>` and `BaseProcessor<T>` to standardize dispatching and consuming.  
**Rationale**: BullMQ provides reliable job processing with retry, delay, scheduling, and rate limiting. The `JobEnvelope<T>` pattern ensures tenant context is preserved when jobs execute in background workers. Queue names are centralized in `QueueRegistry`.  
**Evidence**: `common/queue/` directory (QueueRegistry, BaseQueueService, BaseProcessor), processors in `notifications.processor.ts`, `orders.processor.ts`, `payments.processor.ts`, `delivery retries in shipping`, `workflows.processor.ts`, `customers.processor.ts`.

---

## ADR-009: nestjs-cls for Request-Scoped Tenant Context

**Date**: Phase 2  
**Status**: Accepted  
**Context**: Tenant context (tenantId, userId, storeId) must be available throughout the entire request lifecycle without explicit parameter passing through every function call.  
**Decision**: Use `nestjs-cls` (Continuation-Local Storage) to maintain request-scoped context, accessed via `ContextService`.  
**Rationale**: CLS enables transparent context propagation without cluttering service method signatures. The `TenantGuard` sets the context, and any service can access `tenantId` via `this.contextService.tenantId`. For background jobs, `restoreFromEnvelope()` re-establishes context from the `JobEnvelope`.  
**Evidence**: `ContextModule` imported in `app.module.ts`, `ContextService` in `common/context/`, `TenantGuard` setting context, services accessing `this.contextService.tenantId`.

---

## ADR-010: AES-256-GCM Field-Level Encryption

**Date**: Phase 2  
**Status**: Accepted  
**Context**: Sensitive data (integration credentials, API keys) must be encrypted at rest in the database, not just hashed.  
**Decision**: Implement `EncryptionService` using AES-256-GCM with the format `v1:iv:authTag:ciphertext`. Require a 32-byte encryption key via environment variable.  
**Rationale**: AES-256-GCM provides authenticated encryption, preventing both tampering and reading. The versioned prefix (`v1:`) enables future algorithm migration. Used in the integrations module for credential storage.  
**Evidence**: `common/crypto/crypto.service.ts` (or `encryption.service.ts`), `ENCRYPTION_KEY` in test setup, credential encryption in `integrations/services/credential-manager.service.ts`.

---

## ADR-011: Event-Driven Inter-Module Communication

**Date**: Phase 3  
**Status**: Accepted  
**Context**: Modules need to react to each other's domain events without creating circular dependencies (e.g., when an order is created, inventory should be decremented, audit should log it, notifications should be sent).  
**Decision**: Use `@nestjs/event-emitter` for in-process domain events. Event names follow `<entity>.<action>` convention. Listeners are defined in `*.listener.ts` files within the responding module.  
**Rationale**: Event-driven architecture decouples modules. The audit module listens to all events without the source modules knowing about audit. The inventory module listens to `order.created` to decrement stock. Event classes inherit from base classes in `@amos/shared`.  
**Evidence**: `EventEmitterModule.forRoot()` in `app.module.ts`, `audit.listener.ts`, `inventory.listener.ts`, `notifications.listener.ts`, event base classes in `packages/shared/src/events/`.

---

## ADR-012: Multi-Provider Shipping Integration

**Date**: Phase 3  
**Status**: Accepted  
**Context**: The Algerian e-commerce market relies on multiple local shipping carriers. Each carrier has different APIs, pricing models, and coverage areas.  
**Decision**: Implement a pluggable shipping provider architecture with a `ShippingProviderRegistry`, individual provider adapters (Yalidine, Ecotrack, ZR Express, Noest, Maystro, DHD, EMS, Mock), a rate calculation engine, and automated delivery retry via BullMQ.  
**Rationale**: Algeria's shipping landscape is fragmented. No single carrier covers all 58 wilayas reliably. The registry pattern allows adding new carriers without modifying existing code. The rate engine supports flat-rate and wilaya-based pricing. Webhook ingest handles carrier status callbacks.  
**Evidence**: `shipping/` module with 18+ subdirectories, `shipping-provider.registry.ts`, individual provider files, `shipping-rate.engine.ts`, `retry-engine.service.ts`, `retry-engine.processor.ts`.

---

## ADR-013: Modular Pricing Pipeline

**Date**: Phase 3  
**Status**: Accepted  
**Context**: Order pricing involves multiple calculation stages: base item prices, discounts, coupons, shipping costs, and taxes. These stages may change independently.  
**Decision**: Implement a modular pricing pipeline that processes calculation stages sequentially: base price resolution → discount application → coupon validation → shipping cost addition → tax calculation (TVA 19%) → grand total assembly.  
**Rationale**: The pipeline pattern makes each pricing stage independently testable and replaceable. New pricing rules (e.g., wholesale tiers, loyalty discounts) can be added as new pipeline stages without modifying existing ones. The pricing service is consumed by both `orders/` and `checkout/` modules.  
**Evidence**: `pricing/` module with `pricing.service.ts`, `modifiers/` and `pipeline/` subdirectories, `pricing.service.spec.ts` (unit tests).

---

## ADR-014: Double-Entry Accounting Ledger

**Date**: Phase 4  
**Status**: Accepted  
**Context**: The platform needs financial tracking that goes beyond simple revenue recording — it needs to support accurate profit/loss calculations, multi-account tracking, and financial reporting.  
**Decision**: Implement a double-entry accounting system in the `finance/` module with a chart of accounts, ledger entries, posting rules engine, period management, and exchange rate service.  
**Rationale**: Double-entry accounting is the standard for financial systems. Every transaction creates balanced debit and credit entries, ensuring the books always balance. The posting rules engine automates financial recording when domain events occur (e.g., shipping events trigger financial postings via `shipping-event.listener.ts`).  
**Evidence**: `finance/` module with 11 files across `controllers/`, `listeners/`, `services/` (chart-of-accounts.service.ts, ledger.service.ts, posting-rule-engine.service.ts, period-management.service.ts, exchange-rate.service.ts).

---

## ADR-015: Plugin Architecture with Typed Provider Contracts

**Date**: Phase 5  
**Status**: Accepted  
**Context**: The platform needs extensibility for payments, delivery, AI, and notifications without core code modifications.  
**Decision**: Define typed plugin provider contracts in `@amos/shared` (`packages/shared/src/plugins/`) with interfaces for payment providers, delivery providers, AI providers, and notification providers. Include a plugin SDK with lifecycle hooks, manifest, and context interfaces.  
**Rationale**: Typed contracts ensure plugins conform to expected interfaces. The SDK defines how plugins are loaded, initialized, activated, and deactivated. This enables future marketplace-style extensibility.  
**Current state**: The contract interfaces are defined and the billing module implements multi-provider payments (Stripe, Paddle, Manual). The shipping module implements multi-provider delivery. Full plugin marketplace is not yet built.  
**Evidence**: `packages/shared/src/plugins/` (contracts/ and sdk/ subdirectories), `billing/providers/`, `shipping/` provider adapters.

---

## ADR-016: Idempotent Checkout with SHA-256 Fingerprinting

**Date**: Phase 3  
**Status**: Accepted  
**Context**: Checkout operations must not process duplicate orders due to network retries, double-clicks, or client-side bugs.  
**Decision**: Implement idempotency in the checkout module using Redis-cached idempotency keys with 24-hour TTL, combined with SHA-256 payload fingerprinting to detect replay attacks with modified data.  
**Rationale**: The idempotency key (`checkout_idempotency:{tenantId}:{storeId}:{key}`) ensures the same checkout request returns the same result within 24 hours. The SHA-256 fingerprint prevents attackers from reusing a valid idempotency key with a different payload.  
**Evidence**: `checkout/checkout.service.ts`, Redis key pattern in checkout logic.

---

## ADR-017: DDD in Core Domains (Inventory)

**Date**: Phase 3  
**Status**: Accepted  
**Context**: The inventory domain has complex business rules (stock reservations, transfers, reconciliation) that benefit from explicit domain modeling.  
**Decision**: Apply Domain-Driven Design patterns in the inventory module: Aggregate Roots (`InventoryAggregate`, `InventoryTransferAggregate`), repository interfaces, use cases, and separate domain/application/infrastructure layers.  
**Rationale**: DDD provides clear boundaries for domain logic, making it testable independently of infrastructure. The in-memory repository enables unit testing without a database.  
**Note**: The `orders-prototype/` module also experiments with DDD patterns but its service is an empty stub. The production order system (`orders/`) uses the standard Controller → Service → Prisma pattern.  
**Evidence**: `inventory/` module structure (domain/, application/, infrastructure/ directories), `inventory.aggregate.ts`, `inventory-transfer.aggregate.ts`, `prisma-inventory.repository.ts`, `in-memory-inventory.repository.ts`.

---

## ADR-018: Feature Flags with Pluggable Providers

**Date**: Phase 5  
**Status**: Accepted  
**Context**: Feature rollout needs to be controllable without code deployments.  
**Decision**: Implement a feature flag system in `@amos/shared` with a `FeatureFlagService` and pluggable providers (`EnvironmentProvider`, `MemoryProvider`).  
**Rationale**: Pluggable providers allow starting with simple environment-variable-based flags and later migrating to a dedicated service (LaunchDarkly, Unleash) without changing consuming code.  
**Current state**: The interfaces and two providers are implemented. Feature flags are not yet widely consumed by application code.  
**Evidence**: `packages/shared/src/feature-flags/` (feature-flag.service.ts, providers/environment.provider.ts, providers/memory.provider.ts).

---

Each new significant technical decision should be added to this document following the same format.
