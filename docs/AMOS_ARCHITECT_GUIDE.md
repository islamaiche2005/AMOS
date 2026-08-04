# AMOS Architect Guide: Engineering Constitution

**Status:** ACTIVE  
**Last Updated:** 2026-08-04  

This document serves as the permanent engineering constitution of the AMOS project. All human developers and AI assistants must strictly adhere to these rules.

---

## 1. Project Vision

### Long-Term Vision
AMOS aims to be the premier Multi-Tenant SaaS E-Commerce Operations Platform tailored specifically for the Algerian Market, providing robust, scalable, and fully localized e-commerce infrastructure.

### Design Philosophy
- **Reliability over Speed**: A stable, predictable system is infinitely more valuable than a fast, broken one.
- **Architectural Purity**: Code must reflect the real-world business domains it serves.
- **Scalability by Design**: Multi-tenancy and data isolation must be baked into the foundational layer, not bolted on.

### Engineering Principles
- **No Magic**: Explicit dependencies, strict typings, and clear boundaries. 
- **Protect Production Data**: Migrations must never be destructive without explicitly written, reviewed data transition strategies.

---

## 2. Architecture Rules

### DDD Boundaries
- Core domains (e.g., Inventory, Orders) must follow Domain-Driven Design principles.
- Use-cases must orchestrate domain logic; Controllers must only handle HTTP mapping.

### Module Independence
- Modules must not directly import providers from other modules.
- Cross-module communication must happen via well-defined Application Services or asynchronous Domain Events.

### Layer Responsibilities
- **Domain**: Pure TypeScript. Business rules, Entities, Value Objects. No framework dependencies.
- **Application**: Use-cases, DTOs, cross-module orchestration.
- **Infrastructure**: Repositories, Prisma mapping, external API clients.
- **Presentation**: NestJS Controllers, Guards, Interceptors.

### Dependency Rules
- Outer layers (Presentation/Infrastructure) depend on inner layers (Application/Domain). Inner layers never depend on outer layers.

### Plugin Architecture
- Integrations (Payments, Shipping) must implement standard internal interfaces via Provider Factories. No hardcoded external provider logic in core services.

### Multi-Tenant Rules
- The `tenantId` must be strictly enforced at the Repository interface level for all multi-tenant entities.
- HTTP Controllers must extract the `tenantId` securely from the authenticated Request context, not from user-provided payloads.

---

## 3. Coding Standards

### Backend Conventions
- **NestJS**: Use explicit module encapsulation. Expose only Application Services via `exports`.
- **TypeScript**: Strict mode enabled. No `any` types. Avoid type assertions (`as unknown as X`) in core logic.

### Frontend Conventions
- **Next.js**: Utilize App Router patterns. Keep Server Components and Client Components strictly segregated.
- **State**: Centralize API fetching through a unified, strictly typed API client.

### Prisma Conventions
- Use `@@map` to decouple database table names (snake_case) from Prisma model names (PascalCase).
- Keep migrations atomic. Expand -> Migrate Data -> Contract.

### Naming Conventions
- **Files**: `kebab-case.type.ts` (e.g., `create-order.use-case.ts`, `inventory.aggregate.ts`).
- **Classes**: `PascalCase`.
- **Variables/Functions**: `camelCase`.

### File Organization
Modules must follow: `/domain`, `/application`, `/infrastructure`, `/presentation`.

---

## 4. Git Workflow

### Branch Strategy
- `main`: Production-ready, deployable codebase.
- `feature/*`, `fix/*`, `chore/*`: Short-lived branches merged via Pull Request.

### Commit Conventions
- Use Conventional Commits: `feat(scope): message`, `fix(scope): message`, `chore(scope): message`.
- Enforce atomicity: One commit per logical change.

### Tag Strategy
- Semantic Versioning: `vMAJOR.MINOR.PATCH`.
- Milestone tags: `vX.Y.Z-phaseN` or `vX.Y.Z-stable` to mark phase completions.

### Release Workflow
- Build passing -> Tests passing -> Prisma in sync -> Tag created -> Deploy.

---

## 5. Documentation Rules

### Required Synchronization
The following documents are the Single Source of Truth and **must** always stay updated:
- `PROJECT_STATE.md` (Current reality)
- `ROADMAP.md` (Future milestones)
- `ARCHITECTURE.md` (System design)
- `AI_PLAYBOOK.md` (AI instructions)
- `HANDOVER.md` (Developer transitions)
- `DECISIONS.md` (Architectural records)

### When to Update
- Documentation must be updated immediately before concluding any major architectural phase or refactor, prior to the final milestone commit.

---

## 6. Development Workflow

The required operational order. **Never skip a step.**
1. **Analysis**: Understand the domain and current constraints.
2. **Architecture**: Design the boundaries, interfaces, and data models.
3. **Implementation**: Write the core logic and tests.
4. **Tests**: Verify integration, compilation, and unit logic.
5. **Documentation**: Update all relevant Source of Truth documents.
6. **Commit**: Create atomic, conventional commits.
7. **Push**: Sync to remote.

---

## 7. AI Collaboration Rules

All AI assistants working on AMOS must obey these directives:
- **Never** implement features without prior architectural analysis.
- **Never** change database schema without documenting the reason and impact.
- **Never** bypass DDD boundaries for convenience.
- **Never** remove modules without explicit approval.
- **Never** create migrations that lose production data.
- **Never** introduce breaking changes silently.
- **Always** keep `PROJECT_STATE.md` synchronized.
- **Always** update `ROADMAP.md` after every completed phase.

---

## 8. Definition of Done

A feature is complete only if:
- Build passes (`npm run build`).
- TypeScript passes with zero errors (`tsc --noEmit`).
- Prisma is perfectly synchronized with the database schema.
- Documentation accurately reflects the newly introduced state.
- Conventional Commit is created.
- The repository is clean, stable, and completely Ready for Production.
