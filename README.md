# AMOS

**Multi-Tenant SaaS E-Commerce Operations Platform for the Algerian Market**

---

## Overview

AMOS is a comprehensive e-commerce operations management platform designed specifically for the Algerian market. It provides businesses with tools to manage stores, products, orders, delivery logistics across all 58 Algerian wilayas, team collaboration, and analytics — all within a multi-tenant SaaS architecture.

## Tech Stack

| Layer | Technology |
|---|---|
| **Monorepo** | Turborepo + npm workspaces |
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| **Backend** | NestJS, TypeScript, REST API |
| **Database** | PostgreSQL + Prisma ORM |
| **Cache/Queue** | Redis |
| **Containers** | Docker + Docker Compose |
| **Language** | Arabic (RTL) + French + English |

## Project Structure

```
AMOS/
├── apps/
│   ├── web/              # Next.js admin dashboard
│   └── api/              # NestJS REST API
├── packages/
│   ├── database/         # Prisma schema & migrations
│   ├── shared/           # Shared types, constants, utilities
│   └── config/           # Shared ESLint & TypeScript configs
├── docker/               # Docker configuration
├── docker-compose.yml    # Production-like services
├── docker-compose.dev.yml # Development overrides
└── docs/                 # Additional documentation
```

## Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **Docker** & **Docker Compose** (for database and Redis)
- **PostgreSQL** 16+ (or use Docker)
- **Redis** 7+ (or use Docker)

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd AMOS
```

### 2. Set up environment variables

```bash
cp .env.example .env
# Edit .env with your local configuration
```

### 3. Start infrastructure with Docker

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

### 4. Install dependencies

```bash
npm install
```

### 5. Set up the database

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 6. Start development servers

```bash
npm run dev
```

This starts both the frontend (http://localhost:3000) and API (http://localhost:4000) in development mode with hot reload.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start all apps in development mode |
| `npm run build` | Build all apps and packages |
| `npm run lint` | Lint all apps and packages |
| `npm run test` | Run all tests |
| `npm run format` | Format all code with Prettier |
| `npm run clean` | Remove all build artifacts |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run database migrations |
| `npm run db:seed` | Seed database with sample data |
| `npm run db:studio` | Open Prisma Studio |

## Multi-Tenancy

AMOS is designed as a multi-tenant platform from day one:

- Each organization (tenant) has isolated data
- Tenant resolution via JWT claims
- Row-level tenant isolation on all tenant-scoped tables
- Role-based access control within each tenant

## Security

- JWT-based authentication with refresh tokens
- Role-based access control (RBAC)
- Strict tenant data isolation
- Input validation on all API endpoints
- Prepared for API rate limiting
- Audit logging on sensitive actions
- Soft deletes (no silent data destruction)

## Testing

- E2E tests are located in `apps/api/test/`.
- **Technical Debt**: Currently, E2E tests use the shared local `amos_dev` database. Because multiple E2E test suites (like `stores.e2e-spec.ts` and `products.e2e-spec.ts`) modify shared tables concurrently, running them in parallel causes data collision and intermittent test failures. As a temporary mitigation, tests are executed sequentially using `--runInBand`. 
- **Future Improvement**: We must implement isolated databases per test suite, wrap each test suite in an isolated Prisma transaction, or spin up independent Docker test environments for parallel execution.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture and module design
- [ROADMAP.md](./ROADMAP.md) — Development phases and milestones

## License

Proprietary — All rights reserved.
