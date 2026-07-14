# AMOS — System Architecture

## Overview

AMOS is a multi-tenant SaaS platform organized as a Turborepo monorepo. It follows a modular, layered architecture with clear separation between frontend, backend, and shared packages.

## Architecture Diagram

```
┌────────────────────────────────────────────────────────────┐
│                     CLIENTS                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐    │
│  │ Browser  │  │ Mobile   │  │ External Integrations│    │
│  │(Dashboard)│  │ (Future) │  │ (Sheets, Meta, API) │    │
│  └────┬─────┘  └────┬─────┘  └──────────┬───────────┘    │
└───────┼──────────────┼───────────────────┼────────────────┘
        │              │                   │
┌───────▼──────────────▼───────────────────▼────────────────┐
│                   API GATEWAY (NestJS)                     │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  Rate Limiting │ CORS │ Auth │ Tenant Resolution    │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐   │
│  │   Auth   │ │  Users   │ │ Tenants  │ │   Stores   │   │
│  │  Module  │ │  Module  │ │  Module  │ │   Module   │   │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐   │
│  │ Products │ │  Orders  │ │ Delivery │ │ Analytics  │   │
│  │  Module  │ │  Module  │ │  Module  │ │   Module   │   │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘   │
│                                                           │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  Guards │ Interceptors │ Filters │ Pipes │ Config   │  │
│  └─────────────────────────────────────────────────────┘  │
└──────────┬───────────────────────────────┬────────────────┘
           │                               │
    ┌──────▼──────┐                 ┌──────▼──────┐
    │ PostgreSQL  │                 │    Redis    │
    │  (Prisma)   │                 │(Cache/Queue)│
    └─────────────┘                 └─────────────┘
```

## Multi-Tenancy Strategy

### Approach: Shared Database with Row-Level Isolation

All tenant-scoped tables include a `tenantId` foreign key. Every database query is automatically scoped to the current tenant.

### Tenant Resolution Flow

1. Client sends request with JWT bearer token
2. `AuthGuard` validates JWT and extracts user payload
3. `TenantGuard` extracts `tenantId` from JWT claims
4. `TenantGuard` attaches tenant context to the request
5. Service layer uses tenant context to scope all queries
6. Prisma queries filter by `tenantId`

### Security Boundaries

- **Never** allow cross-tenant data access
- **Always** validate tenantId against the authenticated user's memberships
- **Audit** all cross-tenant access attempts

## Module Architecture

### 1. Authentication & Users Module
- JWT-based authentication with HttpOnly cookies
- RefreshSession model for multi-device token rotation and revocation
- Anti-CSRF protection using synchronizer token pattern
- User registration, login, and tenant switching
- Password hashing with bcrypt

### 2. Tenants / Organizations Module
- Tenant CRUD operations
- Tenant settings and configuration
- Subscription plan association
- Member invitation system

### 3. Stores Module
- Multi-store support per tenant
- Store settings and configuration
- Store-level analytics

### 4. Products & Inventory Module
- Product CRUD with variants
- Inventory tracking per store
- Bulk import/export
- Product categories and tags

### 5. Orders Module
- Order lifecycle management
- Order confirmation workflow
- Order tracking with status history
- Order items with pricing

### 6. Delivery Module
- Delivery company management
- Wilaya-based pricing (58 Algerian wilayas)
- Custom delivery pricing rules
- Wilaya-to-delivery-company routing
- Delivery status tracking

### 7. Analytics Module
- Revenue and profit calculations
- Order analytics and trends
- Store performance metrics
- Custom date range filtering

### 8. Integrations (Future)
- Google Sheets sync
- Meta / Facebook catalog integration
- External store connectors
- Webhook system

### 9. AI Assistant (Future)
- Order processing automation
- Smart routing suggestions
- Demand forecasting
- Natural language queries

### 10. Audit & Compliance
- All sensitive actions logged
- Immutable audit trail
- User action history
- Data retention policies

### 11. Subscription & Plans
- Plan tiers (Free, Starter, Pro, Enterprise)
- Feature gating per plan
- Usage tracking and limits
- Billing integration ready

## RBAC — Role-Based Access Control

```
SUPER_ADMIN          (Platform-level, manages all tenants)
  └── OWNER          (Tenant owner, full tenant access)
       └── MANAGER   (Can manage stores, orders, team)
            └── AGENT (Can process orders, limited access)
```

### Permission Matrix

| Resource | Super Admin | Owner | Manager | Agent |
|----------|:-----------:|:-----:|:-------:|:-----:|
| Platform Settings | ✅ | ❌ | ❌ | ❌ |
| Tenant Settings | ✅ | ✅ | ❌ | ❌ |
| Team Management | ✅ | ✅ | ✅ | ❌ |
| Store Management | ✅ | ✅ | ✅ | ❌ |
| Products | ✅ | ✅ | ✅ | 👁️ |
| Orders | ✅ | ✅ | ✅ | ✅ |
| Analytics | ✅ | ✅ | ✅ | ❌ |
| Delivery Config | ✅ | ✅ | ✅ | ❌ |
| Integrations | ✅ | ✅ | ❌ | ❌ |
| Audit Logs | ✅ | ✅ | ❌ | ❌ |

## Data Flow

### Order Processing Flow

```
New Order → Confirmation Queue → Confirmed
    │              │                  │
    │         (Agent review)     Assign Delivery
    │              │                  │
    ▼              ▼                  ▼
 Rejected    Needs Follow-up    Pickup Ready
                                     │
                                     ▼
                              In Transit → Delivered
                                     │         │
                                     ▼         ▼
                                  Returned   Completed
```

## API Design Conventions

- **Base URL**: `/api/v1`
- **Authentication**: HttpOnly Cookies (`amos-access-token`, `amos-refresh-token`)
- **CSRF Protection**: Header `X-CSRF-Token` required for mutating requests
- **Pagination**: `?page=1&limit=20`
- **Filtering**: `?status=confirmed&wilaya=16`
- **Sorting**: `?sort=createdAt&order=desc`
- **Response format**: `{ data, meta, error }`
- **Error format**: `{ statusCode, message, error, timestamp }`

## Database Conventions

- All tables use UUID primary keys
- All tenant-scoped tables have `tenantId` column with index
- `createdAt` and `updatedAt` on all tables
- Soft delete via `deletedAt` timestamp (nullable)
- Enums stored as PostgreSQL native enums
- JSON columns for flexible metadata
