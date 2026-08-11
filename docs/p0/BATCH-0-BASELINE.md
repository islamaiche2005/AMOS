# Batch 0 — Baseline & Safety Verification

Date: 2026-08-11. Scope: baseline only; no architecture, Prisma, migration, dependency, business-logic, commit, or push changes.

## Git baseline

- Branch: `main`
- Commit: `00d88083cc58a61b2a6da6b9baed3c830dacf4ee`
- Initial and final status: clean. The auto-fixing lint command temporarily changed two files; those exact automatic edits were restored.

## Commands and results

| Command | Result | Notes |
| --- | --- | --- |
| `npm run lint` | BLOCKED | PowerShell execution policy prevented `npm.ps1`. |
| `npm.cmd run lint` | FAIL | 78 existing API ESLint errors. Its script uses `--fix`, so it is unsafe for future baseline checks. No fixes retained. |
| `npm.cmd run build` | PASS | API/database/shared and Next.js production builds passed. |
| E2E tests | NOT RUN | Excluded because they may write seeded database data, prohibited in Batch 0. |

## Known baseline failures / warnings

- 78 API lint errors, predominantly unused variables/arguments across analytics, billing, communication, finance, IAM, integrations, inventory, marketing, notifications, shipping, workflows, and tests.
- Next build warnings: missing hook dependencies in `OrderDetailsPanel`, `WilayaPricesTable`, and `MediaUploader`.

## Affected modules and models

- Orders: `Order.status` is used by service/controller/DTO/tests/shared transitions/frontend displays; it drives confirmation, inventory reservation, fulfillment/shipment, delivery, and return behavior.
- Shipping: shipment service/controller/webhooks; `Shipment`, history, provider, quote, label and sync models.
- Inventory: warehouse, inventory, movement, transfer, reservation and adjustment; OrdersService transitions reserve/release stock.
- Finance/COD: OrderFinancial, settlement, journal/accounting models; explicit operational COD state is not confirmed.
- Security/runtime: auth/CSRF/tenant/role/permission/store guards, Plugin SDK/contracts, permission registry, events, workflows, queues and integrations.

## Prisma / migration baseline

Schema: `packages/database/prisma/schema.prisma`; migration history includes shipping/delivery and supply-chain core phases. Batch 1 must be additive only: state/history projections, fulfillment/COD/return records, durable outbox, app-install scope, and raw provider-status correlation. No schema or migration was changed.

## Compatibility risks

1. Replacing `Order.status` directly would break API, inventory side effects, frontend and seeded flows.
2. Courier raw state must remain provider-specific alongside canonical shipment state.
3. Existing plugin/integration abstractions must be extended, not bypassed.

## Development flows confirmed by source/build

Login, stores, products, checkout, orders, inventory, shipping, finance and dashboard routes/modules exist and compile. Runtime seeded flows were not executed because Batch 0 forbids database writes.

## Batch 1 candidate files

`schema.prisma` (design only); orders, shipping, inventory, finance, integrations, queue/shared events/plugins/permissions; and order/shipping/inventory/finance/checkout frontend/tests.

## Do not touch

Monorepo layout; auth/CSRF/tenant/store guards; shipping/inventory foundations; accounting core; Plugin SDK/provider contracts; event/workflow/queue base; dashboard/login route contracts.

## Readiness

**BLOCKED** pending approval of additive data-model detail and verified courier sandbox/API/webhook contracts. Build is green; lint debt must be tracked separately, not auto-fixed during P0.
