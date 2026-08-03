# PROJECT_STATE.md — AMOS Current State

> **Date:** 2026-08-03
>
> This document is the single source of truth for the current state of the AMOS project.
> It must be updated whenever the codebase state changes significantly.

---

## 1. Project Identity

| Property | Value |
|---|---|
| **Name** | AMOS |
| **Description** | Multi-Tenant SaaS E-Commerce Operations Platform for the Algerian Market |
| **Version** | 0.1.0 |
| **License** | Proprietary |
| **Target market** | Algeria (58 wilayas, DZD currency, Arabic RTL + French + English) |

---

## 2. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Monorepo | Turborepo + npm workspaces | turbo ^2.4.0 |
| Frontend | Next.js (App Router) | ^14.2.0 |
| Frontend styling | Tailwind CSS | ^3.4.0 |
| Backend | NestJS | ^10.4.0 |
| Language | TypeScript | ^5.7.0 |
| Database | PostgreSQL | 16 (Alpine) |
| ORM | Prisma | ^6.5.0 |
| Cache/Queue | Redis + BullMQ | Redis 7 Alpine, BullMQ 5.80.4 |
| Auth | Passport.js + JWT | passport ^0.7.0, @nestjs/jwt ^10.2.0 |
| Encryption | AES-256-GCM | Custom EncryptionService |
| Containerization | Docker + Docker Compose | Node 20 Alpine |
| Runtime | Node.js | >=20.0.0 |

---

## 3. Repository Structure

```
AMOS/
├── apps/
│   ├── api/         # @amos/api — NestJS REST API
│   └── web/         # @amos/web — Next.js admin dashboard
├── packages/
│   ├── database/    # @amos/database — Prisma schema, migrations, seed
│   ├── shared/      # @amos/shared — Domain types, constants, utilities
│   └── config/      # @amos/config — Shared ESLint + TypeScript configs
├── docker/          # Dockerfiles + postgres init script
├── docs/            # Project documentation
├── docker-compose.yml
├── docker-compose.dev.yml
├── turbo.json
└── package.json
```

---

## 4. Backend Module Inventory

27 modules in `apps/api/src/modules/`:

| Module | Status | Files | Description |
|---|---|---|---|
| auth | ✅ Implemented | 7+ | JWT login, register, refresh tokens, Passport strategies, HttpOnly cookies |
| users | ✅ Implemented | 5 | Profile CRUD, password change, audit trail |
| tenants | ✅ Implemented | 5 | Tenant creation, 14-day trial subscription, member invitations |
| stores | ✅ Implemented | 5 | Multi-store CRUD, slug uniqueness, UserStoreAccess grants |
| products | ✅ Implemented | 7 | CRUD, variants (SKU/barcode uniqueness), auto-slug, media reordering |
| catalog (categories, brands, collections, tags) | ⚠️ Partial | 12 | 4 sub-modules with CRUD; uses dynamic Prisma access |
| attributes | ⚠️ Partial | 3 | Product attribute CRUD; uses dynamic Prisma access |
| inventory | ✅ Implemented | 8+ | DDD architecture: aggregates, use-cases, repositories; multi-warehouse, transfers, reservations |
| warehouses | ✅ Implemented | 5 | Warehouse CRUD, code uniqueness per tenant |
| orders | ✅ Implemented | 6 | Transactional placement with inventory reservation + pricing engine, status machine, audit logging |
| checkout | ✅ Implemented | 5 | Idempotent checkout (Redis + SHA-256 fingerprinting) |
| customers | ✅ Implemented | 5 | CRUD, phone dedup, auto-stats recalc on order.completed |
| delivery | 🔲 Scaffold | 3 | Stub endpoints returning 'Phase 3'; actual logic lives in shipping |
| shipping | ✅ Implemented | 18+ subdirs | Multi-provider carriers (Yalidine, Ecotrack, ZR Express, Noest, Maystro, DHD, EMS), rate engine, wilaya-based pricing, BullMQ retries, webhook ingest |
| pricing | ✅ Implemented | 5+ | Modular pipeline: base price → discounts → coupons → shipping → tax → grand total |
| payments | ✅ Implemented | 7+ | Manual capture, partial/full refunds, dynamic status recalculation |
| analytics | ✅ Implemented | 3+ | Store-scoped overview metrics, time-series trends, order distribution |
| notifications | ✅ Implemented | 24 | Multi-channel engine (Email, Telegram, In-App, Webhooks), custom `{{variable}}` templates, BullMQ |
| audit | ✅ Implemented | 5 | Fire-and-forget logging, sensitive field redaction, event listener, has unit tests |
| finance | ✅ Implemented | 11 | Double-entry accounting ledger, chart of accounts, posting rules, exchange rates |
| billing | ✅ Implemented | 15 | Subscriptions, plans, usage tracking, coupons; multi-provider (Stripe, Paddle, Manual) |
| integrations | ✅ Implemented | 12 | Meta Ads connector, credential encryption, sync engine, rate limiting, health monitoring |
| workflows | ✅ Implemented | 9+ | Automation engine: triggers, conditions, actions, templates, scheduled runner |
| iam | ⚠️ Partial | 10 | RBAC with custom roles + permissions; invitations.service.ts and teams.service.ts are empty stubs |
| media | ✅ Implemented | 7 | Upload, image variant/thumbnail pipelines, has unit tests |
| storage | ✅ Implemented | 8 | Pluggable multi-provider: Local, MinIO, Cloudflare R2, AWS S3; has unit tests |
| orders-prototype | ⚠️ Experimental | 6+ | DDD prototype for order lifecycle state machine; service is empty stub |

**Summary:** 21 fully implemented, 4 partially implemented, 1 scaffold, 1 experimental

---

## 5. Frontend Dashboard Status

| Page | Status | Notes |
|---|---|---|
| Login | ⚠️ Partial | Sign-in form with workspace/tenant selection |
| Dashboard overview | ⚠️ Partial | Stat cards with layout shell |
| Products (list/detail/new) | ⚠️ Partial | Full components, form, media gallery, variants; has API layer |
| Orders (list/detail) | ⚠️ Partial | Table, detail panel, search, filters; has API layer |
| Customers | 🔲 Placeholder | EmptyState component |
| Inventory | 🔲 Placeholder | EmptyState component |
| Shipping | 🔲 Placeholder | EmptyState component |
| Analytics | 🔲 Placeholder | EmptyState component |
| Finance | 🔲 Placeholder | EmptyState component |
| Users | 🔲 Placeholder | EmptyState component |
| Settings | 🔲 Placeholder | EmptyState component |
| Marketing | 🔲 Placeholder | EmptyState component |
| AI | 🔲 Placeholder | EmptyState component |
| Plugins | 🔲 Placeholder | EmptyState component |

> [!NOTE]
> There is no `stores` page in the frontend dashboard. 10 of 14 dashboard pages are empty placeholders.

---

## 6. Database Status

- **Schema:** 3,609 lines, 50+ models in `prisma/schema.prisma`
- **Migrations:** 9 sequential migrations (Phase 2 through Phase 22)

| # | Migration |
|---|---|
| 1 | `20260714110843_phase2_init` |
| 2 | `20260714120000_phase3_store_core` |
| 3 | `20260714130000_phase4_product_catalog_core` |
| 4 | `20260714215801_phase5_inventory_stock_core` |
| 5 | `20260714225141_phase6_orders_lifecycle_core` |
| 6 | `20260715075920_phase7_shipping_delivery_core` |
| 7 | `20260729091328_phase21_enterprise_billing` |
| 8 | `20260729091950_phase21_enterprise_billing_defaults` |
| 9 | `20260729140000_phase_22_supply_chain_core` |

- **Seed:** Initializes plans, 8 core wilayas, 22 system permissions, 4 system roles (Owner, Admin, Manager, Employee), default admin (`admin@amos.dz`)

---

## 7. Test Coverage

- **E2E tests:** 16 spec files in `apps/api/test/`:
  `analytics`, `audit`, `checkout`, `delivery-providers`, `finance`, `integrations`, `inventory`, `media`, `orders`, `product-media`, `product-variants`, `products`, `shipping`, `stores`, `tenant-isolation`, `workflows`
- **Unit tests:** 14 spec files across modules:
  `audit`, `media` (3), `orders`, `pricing`, `shipping` (5 providers + registry + manager), `storage`
- **Test infrastructure:** `jest-e2e.json`, `setup.ts`, `app.helper.ts`, `auth.helper.ts`, `database.helper.ts`
- Tests run sequentially (`--runInBand`) due to shared database

---

## 8. Infrastructure Status

| Component | Status | Details |
|---|---|---|
| Docker (API) | ✅ Ready | Multi-stage Node 20 Alpine, runs as unprivileged `nestjs` user |
| Docker (Web) | ✅ Ready | Multi-stage Node 20 Alpine, standalone Next.js |
| Docker Compose | ✅ Ready | PostgreSQL 16, Redis 7, API, Web with healthchecks |
| CI/CD | ❌ Missing | No pipeline configuration exists |
| Monitoring | ❌ Missing | No APM, no metrics endpoint |
| Logging | ⚠️ Basic | Console-based LoggingInterceptor, structured via observability interfaces |

---

## 9. Security Architecture

- **Authentication:** Dual JWT tokens (access 15m + refresh 7d) in HttpOnly cookies
- **CSRF:** HMAC SHA-256 synchronizer token pattern via `x-csrf-token` header
- **Encryption:** AES-256-GCM field-level encryption (`EncryptionService`)
- **Guards:** 6-layer pipeline: Auth → CSRF → Tenant → Role → Permission → StoreAccess
- **Validation:** Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform, enableImplicitConversion)
- **Rate limiting:** `ThrottlerModule` (60s TTL, 100 requests)
- **Soft deletes:** `deletedAt` pattern on all entities
- **Audit:** Automatic action logging with sensitive field redaction

---

## 10. Known Issues & Technical Debt

1. **delivery/ module is a stub** — returns 'Phase 3' strings while shipping/ has full implementation
2. **Multiple competing API clients in frontend** — `api-client.ts` (Axios, port 4000), `api.ts` (fetch-based), `api/products.ts` (direct fetch, port 3001)
3. **Type duplication** between `apps/web/src/types/` and `@amos/shared`
4. **IAM module has empty stubs** for `invitations.service.ts` and `teams.service.ts`
5. **catalog/ and attributes/ use dynamic Prisma access:** `(this.prisma as any)['model']`
6. **CsrfGuard reuses JWT_SECRET** instead of a dedicated CSRF_SECRET
7. **E2E test helper** doesn't register LoggingInterceptor or exact ValidationPipe options from `main.ts`
8. **ConfigModule envFilePath** is relative `../../.env` — fragile if working directory changes
9. **billing/ has empty controllers/ subdirectory** (0 files)
10. **@nestjs/schedule** in root `package.json` instead of api workspace
11. **No CI/CD pipeline exists**
16. **Frontend is ~30% complete** — 10 of 14 dashboard pages are empty placeholders
