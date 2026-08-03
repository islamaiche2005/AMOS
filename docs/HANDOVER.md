# HANDOVER.md — AMOS Developer Onboarding & Handover Guide

> Last updated: 2026-08-03

## 1. What is AMOS?

AMOS is a multi-tenant SaaS platform for managing e-commerce operations in Algeria. It provides businesses with tools to manage stores, products, orders, delivery logistics across all 58 Algerian wilayas, team collaboration, and analytics — all within a multi-tenant architecture.

**Key differentiators:**
- Built specifically for the Algerian market (DZD currency, 58 wilayas, Arabic RTL support)
- Multi-tenant from day one with row-level data isolation
- Integrated with Algerian shipping carriers (Yalidine, Ecotrack, ZR Express, Noest, Maystro, DHD, EMS)
- Supports Algerian payment methods (Cash on Delivery, CCP, BaridiMob)

## 2. Prerequisites

- Node.js >= 20.0.0
- npm >= 10.0.0
- Docker & Docker Compose
- PostgreSQL 16+ (or via Docker)
- Redis 7+ (or via Docker)
- Git

## 3. Getting Started

### Step 1: Clone and install
```bash
git clone <repository-url>
cd AMOS
npm install
```

### Step 2: Set up environment
```bash
cp .env.example .env
# Edit .env with your local configuration
# Required: DATABASE_URL, REDIS_HOST, REDIS_PASSWORD, JWT_SECRET
```

### Step 3: Start infrastructure
```bash
# Start PostgreSQL and Redis via Docker
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

### Step 4: Set up database
```bash
npm run db:generate    # Generate Prisma client
npm run db:migrate     # Run all migrations
npm run db:seed        # Seed with initial data (plans, permissions, roles, admin user)
```

### Step 5: Start development
```bash
npm run dev
# API: http://localhost:4000/api/v1
# Web: http://localhost:3000
```

### Default credentials (from seed)
- Email: admin@amos.dz
- Password: (set in .env as SUPER_ADMIN_PASSWORD or check seed.ts)

## 4. Project Architecture at a Glance

```
AMOS (Turborepo monorepo)
│
├── apps/api/          → NestJS REST API (port 4000)
│   └── src/modules/   → 27 domain modules
│
├── apps/web/          → Next.js 14 dashboard (port 3000)
│   └── src/app/       → App Router pages
│
├── packages/database/ → Prisma schema + migrations
├── packages/shared/   → Domain types, constants, utilities
└── packages/config/   → Shared ESLint + TypeScript configs
```

### Backend Security Pipeline
Every API request passes through 6 guards in order:
1. **AuthGuard** — JWT verification
2. **CsrfGuard** — CSRF token validation
3. **TenantGuard** — Tenant membership check
4. **RoleGuard** — Role-based authorization
5. **PermissionGuard** — Permission-based authorization
6. **StoreAccessGuard** — Store-level access control

## 5. Where Things Live

### Backend (apps/api/src/)

| Directory | Purpose |
|---|---|
| `main.ts` | App bootstrap (CORS, validation, Swagger, guards, interceptors) |
| `app.module.ts` | Root module importing all 27 domain modules + infrastructure |
| `common/guards/` | 6 global guards (auth, csrf, tenant, role, permission, store-access) |
| `common/context/` | Tenant context service using nestjs-cls |
| `common/crypto/` | AES-256-GCM encryption service |
| `common/decorators/` | @Public, @CsrfExempt, @RequireRoles, @RequirePermissions, @CurrentUser, @CurrentTenant |
| `common/filters/` | Global HTTP exception filter |
| `common/interceptors/` | Logging and response transform interceptors |
| `common/queue/` | BullMQ infrastructure (BaseQueueService, BaseProcessor, QueueRegistry) |
| `common/redis/` | Redis module and service |
| `modules/` | All 27 domain modules |
| `prisma/` | PrismaModule and PrismaService |
| `config/` | 8 typed configuration namespaces |

### Frontend (apps/web/src/)

| Directory | Purpose |
|---|---|
| `app/` | Next.js App Router pages and layouts |
| `components/` | React components organized by feature (dashboard, orders, products, layout, ui) |
| `lib/api-client.ts` | Axios HTTP client with auth interceptors |
| `lib/design-system.ts` | Design system tokens |
| `providers/auth-provider.tsx` | Authentication context provider |
| `middleware.ts` | Route protection middleware |
| `styles/globals.css` | Tailwind + custom amos-* component classes |
| `types/` | Frontend TypeScript interfaces |

### Database (packages/database/)

| File | Purpose |
|---|---|
| `prisma/schema.prisma` | 3,609-line schema with 50+ models |
| `prisma/seed.ts` | Database seeder (plans, wilayas, permissions, roles, admin) |
| `prisma/migrations/` | 9 sequential migrations |
| `src/index.ts` | PrismaClient singleton and type re-exports |

### Shared (packages/shared/src/)

| Directory | Purpose |
|---|---|
| `constants/` | App constants, wilayas (58, trilingual), order statuses with state transitions |
| `types/` | Core enums (TenantRole, OrderStatus, ProductStatus, etc.) |
| `permissions/` | ~30 granular permissions with PermissionRegistry |
| `events/` | Domain event base classes and constants |
| `plugins/` | Plugin SDK interfaces (payment, delivery, AI, notification providers) |
| `feature-flags/` | Feature flag service with pluggable providers |
| `observability/` | Logging, metrics, tracing, health, audit interfaces |
| `storage/` | IStorageProvider interface |
| `utils/` | Clock, ID generator utilities |

## 6. Key Workflows

### Adding a new API module
1. Create directory: `apps/api/src/modules/<name>/`
2. Create files: `<name>.module.ts`, `<name>.controller.ts`, `<name>.service.ts`
3. Create `dto/` directory with DTOs using `class-validator`
4. Import the module in `apps/api/src/app.module.ts`
5. Add route protection with `@RequirePermissions()` or `@RequireRoles()`
6. Ensure all queries filter by `tenantId` from `ContextService`

### Modifying the database schema
1. Edit `packages/database/prisma/schema.prisma`
2. Run `npm run db:generate` to regenerate Prisma client
3. Run `npm run db:migrate` to create and apply a migration
4. Update `packages/database/prisma/seed.ts` if new reference data is needed
5. Update `packages/shared/src/types/` if new enums or types are added

### Adding a new frontend page
1. Create route file: `apps/web/src/app/dashboard/<route>/page.tsx`
2. Add navigation link in `apps/web/src/components/layout/Sidebar.tsx`
3. Use Server Components by default, `'use client'` only for interactive leaves
4. Use the Axios client from `apps/web/src/lib/api-client.ts` for API calls
5. Use existing UI components from `apps/web/src/components/ui/`

### Adding a background job
1. Register queue name in `apps/api/src/common/queue/queue.constants.ts` (QueueRegistry)
2. Create a processor extending `BaseProcessor<T>` in your module
3. Create a service extending `BaseQueueService<T>` for dispatching
4. Use `JobEnvelope<T>` to pass tenant context to background workers

## 7. Testing

### E2E tests
```bash
# Run all E2E tests (sequential due to shared DB)
npm run test:e2e

# Run specific test file
cd apps/api && npx jest --config ./test/jest-e2e.json --runInBand <test-file>
```

E2E test helpers:
- `test/helpers/app.helper.ts` — Creates test NestJS application
- `test/helpers/auth.helper.ts` — Generates test auth tokens
- `test/helpers/database.helper.ts` — Database cleanup and seeding

### Unit tests
```bash
# Run unit tests
npm run test

# Run tests in watch mode
cd apps/api && npx jest --watch
```

Existing unit tests exist in: audit, media, storage, pricing, shipping, orders modules.

## 8. Useful Tools

| Tool | Command | Purpose |
|---|---|---|
| Prisma Studio | `npm run db:studio` | Visual database browser |
| Swagger UI | Visit `/api/docs` when API is running | API documentation |
| Docker logs | `docker compose logs -f postgres` | Debug infrastructure |
| Turbo graph | `npx turbo run build --graph` | Visualize build dependency graph |

## 9. Current Focus Areas

Based on the current project state, the main areas that need work are:

1. **Frontend dashboard** — Most pages are EmptyState placeholders. Products and Orders have partial implementations. All other pages need to be built.
2. **Frontend-backend integration** — The API client exists but most pages don't make real API calls yet.
3. **ROADMAP.md update** — The roadmap is outdated and doesn't reflect actual progress.
4. **CI/CD pipeline** — No automation exists for testing, linting, or deployment.
5. **Monitoring & observability** — Interfaces are defined in `@amos/shared` but no implementation exists.
6. **Unit test coverage** — Only a few modules have unit tests.

## 10. Gotchas & Warnings

> [!WARNING]
> - The `delivery/` module is a STUB. All shipping/delivery logic lives in the `shipping/` module.
> - The `orders-prototype/` module is an EXPERIMENT. The production order system is in `orders/`.
> - There are 3 different API clients in the frontend. Use ONLY `apps/web/src/lib/api-client.ts`.
> - The `scratch/` directory at the project root contains 40 one-off scripts. They are NOT part of the application.
> - `ROADMAP.md` shows Phases 2–5 as incomplete, but they are substantially implemented in the codebase.

## 11. Related Documentation

| Document | Path | Description |
|---|---|---|
| Project State | `docs/PROJECT_STATE.md` | Current state of the entire project |
| Architecture | `ARCHITECTURE.md` | System architecture and module design |
| AI Playbook | `docs/AI_PLAYBOOK.md` | Guide for AI coding assistants |
| Decisions | `docs/DECISIONS.md` | Architecture Decision Records |
| IAM Architecture | `docs/architecture/iam.md` | Identity & Access Management design |
| Product Engine | `docs/architecture/product-engine.md` | Product catalog architecture |
| Roadmap | `ROADMAP.md` | Development phases (⚠️ outdated) |
