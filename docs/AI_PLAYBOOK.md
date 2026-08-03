# AI_PLAYBOOK.md — AMOS AI Assistant Guide

> This document is the operational guide for any AI coding assistant working on the AMOS codebase.
> Read this before making any changes.

## 1. Project Overview

AMOS is a multi-tenant SaaS e-commerce operations platform targeting the Algerian market. It is a Turborepo monorepo with:
- **Backend**: NestJS 10 REST API at `apps/api/` (package: `@amos/api`)
- **Frontend**: Next.js 14 App Router at `apps/web/` (package: `@amos/web`)
- **Database**: Prisma ORM on PostgreSQL at `packages/database/` (package: `@amos/database`)
- **Shared Library**: Types, constants, utilities at `packages/shared/` (package: `@amos/shared`)
- **Config**: Shared ESLint + TypeScript configs at `packages/config/` (package: `@amos/config`)

## 2. Critical Rules

### DO:
- Always scope database queries by `tenantId` — this is a multi-tenant system with row-level isolation
- Follow the existing module pattern: `Controller → Service → Prisma` with DTOs for validation
- Use `class-validator` decorators on all DTOs
- Use the `@Public()` decorator to exempt routes from authentication
- Use `@CsrfExempt()` on routes that don't need CSRF protection (e.g., webhooks)
- Use `@RequirePermissions()` and `@RequireRoles()` decorators for authorization
- Use soft deletes (`deletedAt`) — never hard delete records
- Import shared types from `@amos/shared`, not from local re-declarations
- Run `npm run db:generate` after any schema.prisma changes
- Use the `ContextService` (from nestjs-cls) to access `tenantId`, `userId`, `storeId` in services

### DON'T:
- Don't create new tables without `tenantId` (unless they are truly global like `Plan` or `Permission`)
- Don't modify the 6-layer guard pipeline order in app.module.ts (Auth → CSRF → Tenant → Role → Permission → StoreAccess)
- Don't use `(this.prisma as any)['model']` for Prisma access — this is existing tech debt, not a pattern to follow
- Don't add dependencies to the root package.json — add them to the specific workspace (`apps/api`, `apps/web`, or `packages/*`)
- Don't create new API clients in the frontend — use the existing Axios client in `apps/web/src/lib/api-client.ts`
- Don't duplicate types from `@amos/shared` in `apps/web/src/types/`
- Don't hard-code port numbers — use environment variables
- Don't create scratch/fix scripts at the project root — use proper migrations or code changes

## 3. Architecture Patterns

### Backend Module Structure
Every NestJS module should follow this structure:
```
modules/<module-name>/
├── <module-name>.module.ts          # NestJS module definition
├── <module-name>.controller.ts       # REST endpoints
├── <module-name>.service.ts          # Business logic
├── <module-name>.service.spec.ts     # Unit tests (when applicable)
├── dto/                              # Request/response DTOs
│   ├── create-<entity>.dto.ts
│   └── update-<entity>.dto.ts
├── events/                           # Domain events (when applicable)
└── interfaces/                       # Module-specific interfaces (when applicable)
```

For complex domains (like inventory, shipping), DDD-style organization is also used:
```
modules/<module-name>/
├── domain/           # Aggregates, value objects, domain services
├── application/      # Use cases, application services
├── infrastructure/   # Repository implementations
├── dto/
└── <module-name>.module.ts
```

### Guard Pipeline
The API has a 6-layer global guard pipeline registered in `app.module.ts`:
1. `AuthGuard` — JWT verification (bypass with `@Public()`)
2. `CsrfGuard` — HMAC CSRF token validation (bypass with `@CsrfExempt()`)
3. `TenantGuard` — Tenant membership verification
4. `RoleGuard` — Role-based access (use `@RequireRoles()`)
5. `PermissionGuard` — Permission-based access (use `@RequirePermissions()`)
6. `StoreAccessGuard` — Store-level access on `:storeId` routes

### Multi-Tenancy
- Tenant context is propagated via `nestjs-cls` (Continuation-Local Storage)
- Access via `ContextService` which provides: `tenantId`, `userId`, `storeId`, `requestId`, `correlationId`
- Background jobs receive context via `JobEnvelope<T>` which includes tenant context, restored in `BaseProcessor<T>` via `restoreFromEnvelope()`
- Every service method that touches tenant data must filter by `tenantId`

### Event-Driven Communication
- Use `@nestjs/event-emitter` for domain events
- Event names follow the pattern: `<entity>.<action>` (e.g., `order.created`, `order.status_changed`, `inventory.low_stock`)
- Event constants are defined in `@amos/shared` (`packages/shared/src/events/`)
- Listeners are in `*.listener.ts` files within the responding module

### Queue Processing
- Use BullMQ via `@nestjs/bullmq` for async jobs
- Queue names are registered in `QueueRegistry` at `apps/api/src/common/queue/`
- Extend `BaseQueueService<T>` for dispatching jobs
- Extend `BaseProcessor<T>` for consuming jobs (auto-restores tenant context from envelope)
- Processor files use the naming convention `*.processor.ts`

### Frontend Patterns
- Next.js App Router with Server Components as default
- Client Components (`'use client'`) pushed to leaf components for interactivity only
- Forms use `react-hook-form` for state management
- API calls go through the Axios client at `apps/web/src/lib/api-client.ts`
- Styling: Tailwind CSS with custom `amos-*` component classes in `globals.css`
- Design system tokens in `apps/web/src/lib/design-system.ts`
- RTL-first layout (Arabic), with Cairo font for Arabic text and Inter for Latin

## 4. Database Conventions
- All tables use UUID primary keys
- All tenant-scoped tables have `tenantId` column with index
- `createdAt` and `updatedAt` on all tables (auto-managed)
- Soft delete via `deletedAt` timestamp (nullable)
- Enums stored as PostgreSQL native enums
- JSON columns for flexible metadata
- Compound indexes for common queries: `@@index([tenantId, storeId, status])`
- Schema file: `packages/database/prisma/schema.prisma`

## 5. API Conventions
- Base URL: `/api/v1`
- Auth: HttpOnly cookies (`amos-access-token`, `amos-refresh-token`)
- CSRF: `x-csrf-token` header required for mutating requests
- Tenant context: `X-Tenant-Id` header (also extracted from JWT)
- Pagination: `?page=1&limit=20&sort=createdAt&order=desc`
- Response envelope: `{ data, timestamp }` (via TransformInterceptor)
- Error format: `{ statusCode, message, error, timestamp, path }`
- Global validation: whitelist mode, forbids unknown properties, implicit type conversion

## 6. Key File Locations

| Purpose | Path |
|---|---|
| API entry point | `apps/api/src/main.ts` |
| Root module (all imports) | `apps/api/src/app.module.ts` |
| Guard definitions | `apps/api/src/common/guards/` |
| Tenant context service | `apps/api/src/common/context/` |
| Queue infrastructure | `apps/api/src/common/queue/` |
| Prisma schema | `packages/database/prisma/schema.prisma` |
| Database seed | `packages/database/prisma/seed.ts` |
| Shared constants | `packages/shared/src/constants/` |
| Shared types | `packages/shared/src/types/` |
| Permission definitions | `packages/shared/src/permissions/` |
| Event definitions | `packages/shared/src/events/` |
| Feature flags | `packages/shared/src/feature-flags/` |
| Frontend API client | `apps/web/src/lib/api-client.ts` |
| Frontend auth provider | `apps/web/src/providers/auth-provider.tsx` |
| Frontend middleware | `apps/web/src/middleware.ts` |
| Environment template | `.env.example` |
| Docker configs | `docker/`, `docker-compose.yml` |

## 7. Common Commands

| Command | Description |
|---|---|
| `npm run dev` | Start all apps (API on :4000, Web on :3000) |
| `npm run build` | Build all packages and apps |
| `npm run lint` | Lint all workspaces |
| `npm run db:generate` | Generate Prisma client from schema |
| `npm run db:migrate` | Run pending migrations |
| `npm run db:seed` | Seed database with initial data |
| `npm run db:studio` | Open Prisma Studio GUI |
| `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis` | Start local infra |

## 8. Algeria-Specific Context

This platform is built specifically for the Algerian e-commerce market:
- **Currency**: Algerian Dinar (DZD) — no sub-units, whole numbers only
- **Geography**: 58 wilayas (provinces), each with a 2-digit code (01–58)
- **Languages**: Arabic (primary, RTL), French (secondary), English (tertiary)
- **Payment methods**: Cash on Delivery (primary), CCP (postal checking), BaridiMob (mobile payment)
- **Shipping carriers**: Yalidine, Ecotrack, ZR Express, Noest, Maystro, DHD, EMS (all integrated in shipping module)
- **Tax**: TVA (Value Added Tax) at 19%
- **Wilaya data**: All 58 wilayas are defined in `packages/shared/src/constants/wilayas.ts` with Arabic, French, and English names
- **Order status labels**: Defined in `packages/shared/src/constants/order-statuses.ts` with Arabic, French, and English translations

## 9. Current Known Issues to Be Aware Of

1. `delivery/` module is a stub — all shipping/delivery logic is in `shipping/`
2. `orders-prototype/` is an experimental DDD prototype, not the production orders module
3. Frontend has 3 competing API clients — use only `apps/web/src/lib/api-client.ts`
4. Types in `apps/web/src/types/` duplicate `@amos/shared` — prefer importing from shared
5. `ROADMAP.md` is outdated and does not reflect actual implementation progress
6. `scratch/` directory at root contains 40 development scripts that are not part of the application

## 10. Document References

| Document | Path | Purpose |
|---|---|---|
| Project State | `docs/PROJECT_STATE.md` | Current state of the entire project |
| Architecture | `ARCHITECTURE.md` | System architecture and module design |
| IAM Architecture | `docs/architecture/iam.md` | Identity & Access Management design |
| Product Engine | `docs/architecture/product-engine.md` | Product catalog architecture |
| AI Playbook | `docs/AI_PLAYBOOK.md` | This file — AI assistant operational guide |
| Handover | `docs/HANDOVER.md` | Developer onboarding and handover guide |
| Decisions | `docs/DECISIONS.md` | Architecture Decision Records |
| Roadmap | `ROADMAP.md` | Development phases (⚠️ outdated) |
