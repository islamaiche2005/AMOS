# Identity & Access Management (IAM) Architecture

AMOS uses a robust, SaaS-grade Identity & Access Management system based on Role-Based Access Control (RBAC). It is designed from day one to guarantee strict tenant isolation and fine-grained permissions.

## Core Concepts

### 1. Tenant Isolation
Every business in AMOS is a `Tenant`. 
Users are not directly associated with roles or permissions globally. Instead, a `User` belongs to a `Tenant` via a `TenantMembership`.
All access control checks are scoped to a specific `Tenant`.

### 2. Roles
Roles define a collection of permissions.
- **System Roles**: `Owner`, `Admin`, `Manager`, `Employee`. These are created globally (tenantId = null) and seeded automatically.
- **Custom Roles**: Tenants can create their own custom roles by specifying a `tenantId`.

### 3. Permissions
Permissions are immutable strings representing specific granular actions.
Examples: `products.view`, `orders.create`, `inventory.manage`.
Permissions are never renamed after release.

## Data Model

```mermaid
erDiagram
    User ||--o{ TenantMembership : "has many"
    Tenant ||--o{ TenantMembership : "has many"
    TenantMembership ||--o{ MembershipRole : "has many"
    Role ||--o{ MembershipRole : "assigned to"
    Role ||--o{ RolePermission : "grants"
    Permission ||--o{ RolePermission : "belongs to"

    Role {
        string id
        string name
        boolean isSystem
        string tenantId
    }

    Permission {
        string id "e.g., products.view"
        string name
        string module
    }
```

## Permission Resolution Flow

When a user attempts to access a protected route:

1. **Authentication**: The JWT is verified, providing `userId`.
2. **Tenant Context**: The `tenantId` is identified from the URL path or headers via `TenantGuard`.
3. **Membership Check**: The system verifies the user has an active `TenantMembership` for the given `tenantId`.
4. **Role Resolution**: The `MembershipRole` records are fetched to determine the user's assigned `Role`s.
5. **Permission Resolution**: The system aggregates all `Permission`s associated with those `Role`s via `RolePermission`.
6. **Authorization**: The `@RequirePermissions()` or `@RequireRoles()` decorators on the controller are checked against the aggregated permissions/roles.

## AuthIdentity Architecture

To support diverse authentication methods, AMOS uses an `AuthIdentity` model.
A `User` can have multiple `AuthIdentity` records, each mapping to a different `AuthProvider`.

Supported Providers:
- `LOCAL` (Email/Password)
- `GOOGLE`
- `MICROSOFT`
- `GITHUB`
- `PASSKEY` (WebAuthn)
- `LDAP`
- `SSO` (SAML/OIDC)

## Seed Strategy

The initial state of the IAM system is seeded via an idempotent script (`packages/database/prisma/seed.ts`).
1. **Permissions Seed**: All system permissions are upserted by their immutable `id`.
2. **Roles Seed**: System roles (`Owner`, `Admin`, `Manager`, `Employee`) are upserted.
3. **Role-Permission Mappings**: Permissions are selectively mapped to the system roles.
4. **Super Admin**: If an initial super admin user does not exist, they are created and assigned to a default tenant with the `Owner` role.
