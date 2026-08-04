# Phase 21 Enterprise Billing: Redesign Plan & Freeze Status

**Status:** FROZEN  
**Date:** 2026-08-04  

## 1. Current Implementation Status
The `billing` module currently possesses robust domain logic implemented across services (`BillingService`, `PlanService`, `SubscriptionService`) and providers (`StripeProvider`, `PaddleProvider`). The architectural skeleton successfully adheres to the intended Plugin Architecture and Strategy patterns for pricing calculation. However, the module is incomplete. It operates as a "headless" component completely disconnected from the rest of the application due to the absence of API controllers and domain events.

## 2. Missing Controllers
The `controllers/` directory is empty. To make the module functional and consumable by the frontend, the following REST endpoints must be implemented:
- `GET /billing/plans` - List available subscription plans and tiers.
- `GET /billing/subscriptions/current` - Fetch the active subscription and current usage metrics for the tenant.
- `POST /billing/subscriptions` - Create, upgrade, or downgrade a subscription.
- `POST /billing/webhook/stripe` - Ingest external payment gateway webhooks (renewals, failures).
- `POST /billing/coupons/validate` - Validate coupon codes against a plan.

## 3. Missing Events
The `events/` directory is empty. The billing module must emit domain events so that core operational modules (Products, Orders, Tenants) can enforce SaaS limits.
Required events:
- `SubscriptionCreatedEvent`
- `SubscriptionUpgradedEvent`
- `SubscriptionPastDueEvent`
- `SubscriptionCanceledEvent`
- `QuotaExceededEvent`

## 4. Dangerous Database Migrations
The generated Prisma migration (`20260729091328_phase21_enterprise_billing`) is highly destructive. It drops critical scalar and JSON columns across the core e-commerce tables without migrating the existing data into the newly created relational tables:
- **`orders`**: Drops `customerName`, `customerPhone`, `customerAddress`, `wilayaId`, `deliveryPrice`, `totalPrice`.
- **`products`**: Drops `category`, `tags`, `price`, `costPrice`, `compareAtPrice`.
- **`order_items`**: Drops `unitCost`, `skuSnapshot`, `variantSnapshot`.
- **`shipments`**: Drops `addressSnapshot`, `deliveryPrice`.

Merging and executing this migration in its current state will cause catastrophic and irreversible data loss in production.

## 5. Required Data Migration Strategy
To safely merge the database schema updates, the destructive migration must be split into three distinct, atomic steps:
1. **Schema Expansion (Safe)**: Apply a migration that only `CREATE TABLE` and `ADD COLUMN`. Do not drop any legacy columns yet.
2. **Data Migration (Custom SQL)**: Write explicit `INSERT INTO ... SELECT ...` and `UPDATE ... FROM ...` SQL scripts to map the legacy scalar data from the `orders`, `products`, and `shipments` tables into the new relational structure.
3. **Schema Contraction (Destructive)**: Once data is verified, apply a final migration to `DROP COLUMN` on the legacy fields.

## 6. Production Blockers
- **Data Loss Risk**: The aforementioned destructive Prisma migration.
- **API Inaccessibility**: Zero exposed HTTP endpoints.
- **Decoupled Architecture Failure**: Lack of Domain Events means the rest of the application cannot respond to subscription suspensions or quota limits.

## 7. Architectural Redesign Proposal
- **Split the Migration**: Abandon the single monolithic Prisma migration. Re-generate it using the Expand/Migrate/Contract pattern.
- **Expose APIs**: Implement standard NestJS controllers matching the DTOs used by the services.
- **Implement Event Sourcing**: Use NestJS `EventEmitter2` or BullMQ to broadcast subscription lifecycle events across the internal micro-modules.

## 8. Acceptance Criteria Before Merge
- [ ] Prisma schema migrations are split into Expand/Contract phases.
- [ ] A custom SQL data migration script is provided and tested.
- [ ] Controllers are implemented and unit tested.
- [ ] Domain events are emitted on subscription state changes.
- [ ] The `orders`, `products`, and `shipments` modules integrate successfully with the new relational schema without compilation errors.
- [ ] Integration tests verify that quota limits prevent the creation of entities (e.g., stopping Product creation if the Tenant exceeds their plan's `maxProducts`).

## 9. Estimated Implementation Phases
- **Phase A**: Database Recovery (Split migrations and write data mapping scripts).
- **Phase B**: API Exposure (Build and document the controllers).
- **Phase C**: Event Integration (Implement event emitters and listeners in core domains).
- **Phase D**: E2E Verification (Full end-to-end testing of the subscription lifecycle).
