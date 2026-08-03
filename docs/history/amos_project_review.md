# AMOS Project Review — Fresh Filesystem Analysis
> **Date**: 2026-08-03 · **Method**: Direct file/folder inspection only — no cached context used  
> **Verification**: All files inspected belong to the AMOS project. No unrelated content detected.

---

## 1. Project Structure

```
AMOS/
├── apps/
│   ├── api/                              # NestJS REST API (backend)
│   │   ├── src/
│   │   │   ├── main.ts                   # Entry: port 4000, /api/v1 prefix, Swagger, CORS, CSRF
│   │   │   ├── app.module.ts             # Root module: 27 domain modules + 6-layer guard pipeline
│   │   │   ├── app.controller.ts         # Health check endpoint
│   │   │   ├── app.service.ts            # App info service
│   │   │   ├── common/                   # Cross-cutting infrastructure
│   │   │   │   ├── context/              # TenantContext (nestjs-cls: requestId, tenantId, userId, storeId)
│   │   │   │   ├── crypto/               # EncryptionService (AES-256-GCM)
│   │   │   │   ├── decorators/           # @CurrentUser, @Public, @CsrfExempt, @RequireRoles, @RequirePermissions, @CurrentTenant
│   │   │   │   ├── dto/                  # PaginationDto
│   │   │   │   ├── filters/              # HttpExceptionFilter (standard error envelopes)
│   │   │   │   ├── guards/               # AuthGuard, CsrfGuard, TenantGuard, RoleGuard, PermissionGuard, StoreAccessGuard
│   │   │   │   ├── interceptors/         # LoggingInterceptor, TransformInterceptor
│   │   │   │   ├── queue/                # QueueRegistry, BaseQueueService, BaseProcessor, QueueMetricsService
│   │   │   │   └── redis/                # Redis module + service (ioredis, BullMQ-compatible)
│   │   │   ├── config/                   # 8 typed namespace configs (app, database, redis, auth, storage, ai, delivery, notifications)
│   │   │   ├── prisma/                   # PrismaModule + PrismaService
│   │   │   └── modules/                  # 27 domain modules (see §3)
│   │   ├── test/                         # E2E tests (16 spec files + helpers)
│   │   ├── uploads/                      # File upload directory
│   │   ├── nest-cli.json
│   │   └── tsconfig.json / tsconfig.build.json
│   │
│   └── web/                              # Next.js 14 admin dashboard (frontend)
│       ├── src/
│       │   ├── app/
│       │   │   ├── layout.tsx            # Root layout (Cairo + Inter fonts, RTL dir, AuthProvider)
│       │   │   ├── page.tsx              # Landing / redirect to dashboard
│       │   │   ├── (auth)/login/         # Login with workspace/tenant selection
│       │   │   └── dashboard/            # Dashboard routes
│       │   │       ├── page.tsx          # Overview with stat cards
│       │   │       ├── layout.tsx        # Shell (Sidebar + TopNav)
│       │   │       ├── orders/           # Orders list + [id] detail
│       │   │       ├── products/         # Products list, [id] detail, new
│       │   │       ├── customers/        # Customers list (placeholder)
│       │   │       ├── stores/           # Stores management (placeholder)
│       │   │       ├── analytics/        # EmptyState placeholder
│       │   │       ├── settings/         # EmptyState placeholder
│       │   │       ├── inventory/        # EmptyState placeholder
│       │   │       ├── shipping/         # EmptyState placeholder
│       │   │       ├── finance/          # EmptyState placeholder
│       │   │       ├── users/            # EmptyState placeholder
│       │   │       ├── marketing/        # EmptyState placeholder
│       │   │       ├── ai/              # EmptyState placeholder
│       │   │       └── plugins/          # EmptyState placeholder
│       │   ├── components/
│       │   │   ├── ui/                   # EmptyState, ErrorState, LoadingState, ConfirmActionDialog
│       │   │   ├── layout/               # DashboardLayout, Sidebar, TopNav
│       │   │   ├── dashboard/            # ActionMenu, Card, DataTable (w/ FilterBar, Pagination, SearchBar), StateComponents, StatusBadge
│       │   │   ├── orders/               # OrderDetailsPanel, OrdersTable, OrdersSearch, FilterBar, StatusBadge, States
│       │   │   └── products/             # CreateProductForm, MediaGallery, ProductDetails, ProductHeader, ProductsTable, VariantsTable
│       │   ├── lib/                      # API clients (Axios + fetch), design-system.ts, utils.ts, api/orders.ts, api/products.ts
│       │   ├── providers/                # AuthProvider (session init, CSRF, tenant switching)
│       │   ├── styles/                   # globals.css (Tailwind + amos-* component classes)
│       │   ├── types/                    # TypeScript interfaces (index.ts, orders.ts)
│       │   └── middleware.ts             # Auth cookie-based route protection
│       ├── next.config.js
│       ├── tailwind.config.ts
│       └── postcss.config.js
│
├── packages/
│   ├── database/                         # @amos/database — Prisma ORM package
│   │   ├── prisma/
│   │   │   ├── schema.prisma             # 3,609 lines, 50+ models
│   │   │   ├── seed.ts                   # Plans, wilayas, permissions, roles, admin user
│   │   │   └── migrations/              # 9 sequential migrations (Phase 2 → Phase 22)
│   │   ├── scripts/
│   │   │   └── create-migration.js       # Migration utility
│   │   └── src/index.ts                  # PrismaClient singleton + type re-exports
│   │
│   ├── shared/                           # @amos/shared — Domain library
│   │   └── src/
│   │       ├── constants/                # App, 58 Wilayas (AR/FR/EN), order statuses with state transitions
│   │       ├── types/                    # Core enums (TenantRole, OrderStatus, ProductStatus, etc.)
│   │       ├── interfaces/               # Store settings interface
│   │       ├── utils/                    # Clock, ID generator
│   │       ├── permissions/              # ~30 granular permissions, PermissionRegistry, legacy compatibility map
│   │       ├── events/                   # Base, Domain, Application, Integration event abstract classes
│   │       ├── plugins/                  # Plugin SDK (payment, delivery, AI, notification provider contracts)
│   │       ├── observability/            # Audit, health, logger, metrics, tracing interfaces
│   │       ├── storage/                  # IStorageProvider interface
│   │       ├── feature-flags/            # Feature flag service with Environment + Memory providers
│   │       └── index.ts                  # Barrel export
│   │
│   └── config/                           # Shared ESLint + TypeScript configs
│       ├── eslint/base.cjs
│       └── typescript/base.json
│
├── docker/
│   ├── Dockerfile.api                    # Multi-stage Node 20 Alpine (deps → builder → runner)
│   ├── Dockerfile.web                    # Multi-stage Node 20 Alpine (standalone Next.js)
│   └── postgres/init.sql                 # Creates amos_dev + enables uuid-ossp, pg_trgm, citext
│
├── docs/architecture/                    # Architecture documentation (product-engine.md, etc.)
├── scratch/                              # 40 one-off fix/generation scripts (development artifacts)
│
├── docker-compose.yml                    # 4 services: postgres 16, redis 7, api, web (with healthchecks)
├── docker-compose.dev.yml                # Dev overrides (postgres/redis local, api/web in production profile)
├── turbo.json                            # Turborepo pipeline config
├── tsconfig.base.json                    # Root TypeScript config
├── package.json                          # Monorepo root (Turborepo + npm workspaces)
├── ARCHITECTURE.md                       # System architecture document (6 phases)
├── ROADMAP.md                            # Development phases & progress tracking
└── README.md                             # Project overview & setup guide
```

---

## 2. Architecture Summary

| Aspect | Detail |
|---|---|
| **Type** | Multi-tenant SaaS e-commerce operations platform |
| **Target Market** | Algeria (58 wilayas, DZD currency, Arabic RTL + French + English) |
| **Monorepo** | Turborepo + npm workspaces |
| **Backend** | NestJS 10, TypeScript, REST API (`/api/v1`), Swagger (`/api/docs`) |
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, RTL-first |
| **Database** | PostgreSQL 16 + Prisma ORM 6.x (3,609-line schema, 50+ models, 9 migrations) |
| **Cache/Queue** | Redis 7 (ioredis) + BullMQ for async job processing |
| **Auth** | Dual JWT tokens (access + refresh) in HttpOnly cookies, Passport.js, bcrypt, CSRF protection (HMAC SHA-256) |
| **Multi-tenancy** | Row-level isolation (`tenantId` on all scoped tables), CLS-based context propagation |
| **Security** | AES-256-GCM field-level encryption via `EncryptionService` |
| **RBAC** | Hierarchical roles (SUPER_ADMIN > OWNER > MANAGER > AGENT), ~30 granular permissions |
| **Events** | `@nestjs/event-emitter` for domain events, cross-module communication |
| **Soft Deletes** | `deletedAt` pattern on all entities |
| **Containerization** | Docker multi-stage builds, Docker Compose with healthchecks |

### Global Guard Pipeline (6 layers, executed in order)
1. **AuthGuard** — JWT authentication (supports `@Public()` bypass)
2. **CsrfGuard** — HMAC SHA-256 validation of `x-csrf-token` header (supports `@CsrfExempt()`)
3. **TenantGuard** — Validates active tenant membership
4. **RoleGuard** — Validates `@RequireRoles(...)`
5. **PermissionGuard** — Validates `@RequirePermissions(...)`
6. **StoreAccessGuard** — Cross-tenant store access prevention on `:storeId` routes

### Key Architectural Patterns
- **Module pattern**: `Controller → Service → Prisma` per domain
- **DDD in core domains**: Inventory and Orders-Prototype use Aggregate Root pattern with domain/application/infrastructure layers
- **Tenant context**: `nestjs-cls` CLS for per-request tenant/user/store propagation, with `restoreFromEnvelope()` for background job context transfer
- **Response envelope**: All responses wrapped in `{ data, timestamp }`
- **Queue infrastructure**: `BaseQueueService<T>` + `BaseProcessor<T>` abstractions with `JobEnvelope<T>` for context-aware job processing
- **Plugin architecture**: Typed provider contracts for Payment, Delivery, AI, and Notification extensions
- **Multi-provider auth**: `AuthIdentity` model supports LOCAL, GOOGLE, MICROSOFT, GITHUB, PASSKEY, LDAP, SSO

---

## 3. Implemented Modules

### Backend API — 27 Modules

| # | Module | Files | Status | Key Features |
|---|---|---|---|---|
| 1 | **auth** | 7+ | ✅ Full | JWT login, register, refresh, Passport strategies, HttpOnly cookies |
| 2 | **users** | 5 | ✅ Full | Profile CRUD, password change with bcrypt, audit trail |
| 3 | **tenants** | 5 | ✅ Full | Tenant creation, 14-day trial subscription init, member invitations |
| 4 | **stores** | 5 | ✅ Full | Multi-store CRUD, slug uniqueness, UserStoreAccess grants |
| 5 | **products** | 7 | ✅ Full | CRUD, variants (SKU/barcode uniqueness), auto-slug, media reordering |
| 6 | **catalog** | 12 | ⚠️ Partial | 4 sub-modules (brands, categories, collections, tags) — uses dynamic Prisma access |
| 7 | **attributes** | 3 | ⚠️ Partial | Product attribute CRUD — uses dynamic Prisma `(this.prisma as any)` access |
| 8 | **inventory** | 8+ | ✅ Full | **DDD architecture**: aggregates, use-cases, repositories; multi-warehouse, transfers, reservations |
| 9 | **warehouses** | 5 | ✅ Full | Warehouse CRUD, code uniqueness per tenant |
| 10 | **orders** | 6 | ✅ Full | Transactional order placement with inventory reservation + pricing engine, status machine, audit logging |
| 11 | **checkout** | 5 | ✅ Full | Idempotent checkout (Redis + SHA-256 fingerprinting), delegates to OrdersService |
| 12 | **customers** | 5 | ✅ Full | CRUD, phone dedup, auto-stats recalc on `order.completed` event |
| 13 | **delivery** | 3 | 🔲 Scaffold | Stub endpoints returning `"Phase 3"` — actual delivery logic lives in `shipping` |
| 14 | **shipping** | 18+ subdirs | ✅ Full | **Most comprehensive module**: multi-provider carriers (Yalidine, Ecotrack, ZR Express, Noest, Maystro, DHD, EMS), rate engine, wilaya-based pricing, automated retries via BullMQ, webhook ingest |
| 15 | **pricing** | 5+ | ✅ Full | Modular pipeline: base price → discounts → coupons → shipping → tax → grand total |
| 16 | **payments** | 7+ | ✅ Full | Manual capture, partial/full refunds, dynamic status recalc (UNPAID/PAID/PARTIALLY_PAID/REFUNDED) |
| 17 | **analytics** | 3+ | ✅ Full | Store-scoped: overview metrics, time-series trends, order distribution |
| 18 | **notifications** | 21 | ✅ Full | Multi-channel engine (Email, Telegram, In-App, Webhooks), Handlebars templates, BullMQ processor, user preferences |
| 19 | **audit** | 5 | ✅ Full | Fire-and-forget logging, recursive sensitive field redaction, event listener, **has unit tests** |
| 20 | **finance** | 11 | ✅ Full | Double-entry accounting ledger, chart of accounts, posting rules engine, exchange rates, period management |
| 21 | **billing** | 15 | ✅ Full | Subscriptions, plan versioning, usage tracking, coupons; multi-provider payments (Stripe, Paddle, Manual); pricing strategies (Flat, Usage-based) |
| 22 | **integrations** | 12 | ✅ Full | Meta Ads connector, credential encryption, sync engine, rate limiting, health monitoring, executive profit analytics |
| 23 | **workflows** | 9+ | ✅ Full | Automation engine: event triggers, condition evaluation, action execution, templates, scheduled runner |
| 24 | **iam** | 8 | ⚠️ Partial | RBAC with custom roles + permissions; **invitations.service.ts and teams.service.ts are stubs** |
| 25 | **media** | 7 | ✅ Full | Upload, image variant/thumbnail pipelines, storage sync, **has unit tests** |
| 26 | **storage** | 8 | ✅ Full | Pluggable multi-provider engine: Local, MinIO, Cloudflare R2, AWS S3; **has unit tests** |
| 27 | **orders-prototype** | 6+ | ⚠️ Experimental | DDD prototype for order lifecycle state machine — service is empty stub, logic in `DefaultOrderApplicationService` |

**Summary**: 21 fully implemented, 4 partially implemented (catalog, attributes, iam, orders-prototype), 1 scaffold (delivery), 1 experimental duplicate (orders-prototype)

### Frontend Web — Dashboard Pages

| Page | Status | Notes |
|---|---|---|
| Login | ⚠️ Partial | Sign-in form with workspace/tenant selection |
| Dashboard overview | ⚠️ Partial | Stat cards with layout shell |
| Products (list/detail/new) | ⚠️ Partial | Full components (table, form, media gallery, variants), has API layer |
| Orders (list/detail) | ⚠️ Partial | Table, detail panel, search, filters, has API layer |
| Customers | 🔲 Placeholder | EmptyState / "Coming Soon" |
| Stores | 🔲 Placeholder | EmptyState |
| Analytics | 🔲 Placeholder | EmptyState |
| Settings | 🔲 Placeholder | EmptyState |
| Inventory | 🔲 Placeholder | EmptyState |
| Shipping | 🔲 Placeholder | EmptyState |
| Finance | 🔲 Placeholder | EmptyState |
| Users | 🔲 Placeholder | EmptyState |
| Marketing | 🔲 Placeholder | EmptyState |
| AI | 🔲 Placeholder | EmptyState |
| Plugins | 🔲 Placeholder | EmptyState |

### Shared Packages

| Package | Status | Highlights |
|---|---|---|
| `@amos/database` | ✅ Full | 3,609-line Prisma schema, 50+ models, 9 migrations, comprehensive seeder (plans, wilayas, permissions, roles, admin user) |
| `@amos/shared` | ✅ Full | All 58 wilayas (AR/FR/EN), order status state transition matrix, ~30 granular permissions with registry, plugin SDK, event class hierarchy, feature flags, observability interfaces |
| `@amos/config` | ✅ Full | Shared ESLint + TypeScript base configs |

### E2E Test Suite (16 spec files)

| Test File | Domain |
|---|---|
| `analytics.e2e-spec.ts` | Analytics |
| `audit.e2e-spec.ts` | Audit |
| `checkout.e2e-spec.ts` | Checkout |
| `delivery-providers.e2e-spec.ts` | Delivery/Shipping |
| `finance.e2e-spec.ts` | Finance |
| `integrations.e2e-spec.ts` | Integrations |
| `inventory.e2e-spec.ts` | Inventory |
| `media.e2e-spec.ts` | Media |
| `orders.e2e-spec.ts` | Orders |
| `product-media.e2e-spec.ts` | Product Media |
| `product-variants.e2e-spec.ts` | Product Variants |
| `products.e2e-spec.ts` | Products |
| `shipping.e2e-spec.ts` | Shipping |
| `stores.e2e-spec.ts` | Stores |
| `tenant-isolation.e2e-spec.ts` | Multi-tenancy |
| `workflows.e2e-spec.ts` | Workflows |

Test helpers include: `app.helper.ts` (Nest test app initializer), `auth.helper.ts` (token generator), `database.helper.ts` (cleaner/seeder), `setup.ts` (test encryption key).

---

## 4. Current Project Status

### ROADMAP Claims vs Reality

> [!IMPORTANT]
> The ROADMAP.md phase tracking **does not accurately reflect the codebase state**. The document uses a different phase numbering than the migration filenames, and marks earlier phases as incomplete while later phases appear implemented.

| Phase (ROADMAP) | ROADMAP Status | Actual Assessment |
|---|---|---|
| **Phase 1 — Foundation** | ✅ Complete | ✅ **Accurate** — Monorepo, Docker, schema, docs all in place |
| **Phase 2 — Auth & Tenants** | 🔲 Next | ❌ **Inaccurate** — Auth, IAM, Users, Tenants, Guards, CSRF all fully implemented |
| **Phase 3 — E-Commerce Core** | 🔲 Planned | ❌ **Inaccurate** — Stores, Products, Inventory, Orders, Shipping, Checkout all implemented with E2E tests |
| **Phase 4 — Integrations & Analytics** | 🔲 Planned | ❌ **Inaccurate** — Analytics, Finance, Integrations, Notifications all implemented |
| **Phase 5 — Production & AI** | 🔲 Planned | ❌ **Inaccurate** — Billing, Audit, Rate limiting, Throttler all implemented |
| **Phase 6 — Polish** | 🔲 Not started | ✅ **Accurate** — Frontend is mostly placeholders, no CI/CD, no monitoring |

> [!WARNING]
> The ROADMAP.md is significantly out of date. Phases 2–5 are marked as incomplete, but the codebase has substantial implementations for all of them. Only Phase 6 (Polish) accurately reflects reality.

### Overall Status Summary

```
┌─────────────────────────────────────────────────────────┐
│                  AMOS Project Maturity                   │
├──────────────────────┬──────────────────────────────────┤
│ Backend API          │ ██████████████████░░  ~85%       │
│ Database Schema      │ ████████████████████  ~95%       │
│ Shared Library       │ ████████████████████  ~95%       │
│ Frontend Dashboard   │ ████░░░░░░░░░░░░░░░░  ~20%      │
│ E2E Tests            │ ██████████████░░░░░░  ~70%       │
│ Unit Tests           │ ██░░░░░░░░░░░░░░░░░░  ~10%      │
│ CI/CD                │ ░░░░░░░░░░░░░░░░░░░░   0%       │
│ Documentation        │ ████████░░░░░░░░░░░░  ~40%      │
└──────────────────────┴──────────────────────────────────┘
```

---

## 5. Inconsistencies & Issues Detected

### 🔴 Significant Issues

| # | Issue | Details |
|---|---|---|
| 1 | **ROADMAP.md severely outdated** | Marks Phases 2–5 as incomplete, but all have substantial implementations. Migration filenames reference up to "Phase 22" while ROADMAP has 6 phases. The two systems are out of sync. |
| 2 | **`orders-prototype/` duplicate module** | Experimental DDD prototype alongside production `orders/` module. Service is an empty stub. Should be either completed as the canonical implementation or removed. |
| 3 | **`delivery/` module is a stub** | Returns hardcoded `"Phase 3"` strings. Actual delivery/shipping logic lives entirely in the `shipping/` module. Confusing separation of concerns. |
| 4 | **Multiple competing API clients in frontend** | Three different fetching approaches: (1) `api-client.ts` (Axios, port 4000), (2) `api.ts` (custom fetch-based `ApiClient`), (3) `api/products.ts` (direct fetch to port 3001). Port mismatch between clients. |
| 5 | **Type duplication: web vs shared** | `OrderStatus` and `TenantRole` enums defined independently in `apps/web/src/types/index.ts` instead of importing from `@amos/shared`. |

### 🟡 Moderate Issues

| # | Issue | Details |
|---|---|---|
| 6 | **IAM stubs** | `invitations.service.ts` (107 bytes) and `teams.service.ts` (101 bytes) are empty class shells in the IAM module |
| 7 | **Dynamic Prisma access** | `catalog/` and `attributes/` modules use `(this.prisma as any)['model']` instead of typed Prisma access — fragile and bypasses type safety |
| 8 | **CSRF uses JWT_SECRET** | `CsrfGuard` reuses `JWT_SECRET` for HMAC CSRF token validation instead of a dedicated `CSRF_SECRET` |
| 9 | **E2E test helper gaps** | Test app helper registers `TransformInterceptor` and `HttpExceptionFilter` but not `LoggingInterceptor` or the exact `ValidationPipe` options from `main.ts` (`forbidNonWhitelisted`, `enableImplicitConversion`) |
| 10 | **Relative .env path** | `app.module.ts` uses `envFilePath: '../../.env'` — fragile if API is launched from a different working directory |
| 11 | **`billing/` has empty controllers directory** | The `controllers/` subdirectory exists but is empty; billing logic is exposed only via services |

### 🟠 Cleanup / Hygiene Issues

| # | Issue | Details |
|---|---|---|
| 12 | **`scratch/` directory (40 files)** | One-off `fix-lint-*.js`, `fix-ts-*.js`, `gen-*.js` scripts cluttering the repository root |
| 13 | **`diff.txt` (102KB) at root** | Committed git diff — should be removed or gitignored |
| 14 | **Root scratch files** | `check_duplicates.js`, `scratch_check_duplicates.js` don't belong in the repo root |
| 15 | **`@nestjs/schedule` in root `package.json`** | This dependency belongs in the `@amos/api` workspace, not the monorepo root |
| 16 | **`docker-compose.dev.yml` incomplete** | Only overrides postgres/redis (moves api/web to production profile), but doesn't provide source mounting for web service hot reload |

### 🟢 Positive Observations

- ✅ **Consistent module architecture** across all 27 modules
- ✅ **DDD patterns** applied to core domains (Inventory, Orders-Prototype) with proper aggregate/repository separation
- ✅ **Comprehensive security**: 6-layer guard pipeline, AES-256-GCM encryption, CSRF protection, HttpOnly cookies
- ✅ **Algeria-specific depth**: 58 wilayas (trilingual), 8 Algerian shipping carriers integrated, DZD currency, Arabic RTL
- ✅ **Event-driven architecture** properly wired between modules
- ✅ **Queue infrastructure** well-abstracted with `BaseQueueService<T>` + `BaseProcessor<T>` + context envelope pattern
- ✅ **Plugin system** designed with typed provider contracts for extensibility
- ✅ **16 E2E test files** covering major domains including tenant isolation testing
- ✅ **Shared package** is comprehensive with state transition matrices, permission registries, and event class hierarchies
- ✅ **Feature flag system** with pluggable providers (Environment, Memory)
- ✅ **Multi-provider storage** (Local, MinIO, R2, S3) ready for cloud deployment
- ✅ **Double-entry accounting** in finance module — production-grade
