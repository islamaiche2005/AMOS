# P1-17 — Store-scoped warehouse management

## 1. Baseline and scope

- Baseline: `0fc2c9a33d8b49f052b2a2b8d864a264097705e0` on `main`.
- Scope: warehouse administration, canonical inventory-entry links, and store-safe dashboard UX.
- Out of scope: Prisma changes, courier accounts, provider credentials, direct stock-counter writes, warehouse auto-creation, warehouse deletion, and a second inventory ledger.
- The 17 pre-existing files under `research/platforms/evershop/` were treated as unrelated and left untouched and unstaged.

## 2. Discovery and EcomFlow adoption

AMOS already had the correct domain foundations: tenant/store-linked `Warehouse`, versioned `Inventory`, immutable `InventoryMovement` evidence, and the P1-13 receipt/adjust/transfer service. The existing warehouse HTTP surface, however, returned broad Prisma records, was not bounded, did not expose a safe inventory summary, and had no first-class dashboard page.

The EcomFlow material reinforced three principles adopted here:

1. warehouse/location identity must be explicit before stock is entered;
2. stock changes must remain ledger-backed operations rather than editable counters;
3. provider/courier location identity must not be mixed into internal warehouse identity.

No WordPress/PHP implementation was copied. AMOS tenancy, `StoreAccessGuard`, RBAC, Prisma services, design tokens, and inventory transaction patterns remain authoritative.

## 3. Architecture

The flow is now:

`selected store -> store-scoped warehouse -> product variant -> canonical receipt -> inventory balance + PURCHASE movement -> storefront availability`

Warehouse management and inventory mutation remain separate boundaries:

- `WarehousesService` manages warehouse identity, safe address metadata, activation, bounded reads, and aggregate canonical balance summaries.
- `InventoryOperationsService.receive` remains the only dashboard receipt path. It validates the explicit tenant/store/warehouse/product variant, runs a serializable transaction, updates/creates the canonical inventory row, increments its version, and writes movement/audit evidence.
- Warehouse creation never creates inventory or stock.
- An inactive warehouse remains readable for history but P1-13 rejects it for new receipt/transfer selection.

## 4. API routes and contracts

Authenticated routes use `AuthGuard`, `TenantGuard`, `StoreAccessGuard`, `PermissionGuard`, explicit UUID store and warehouse parameters, and current inventory permissions.

| Method | Route | Permission | Purpose |
| --- | --- | --- | --- |
| `GET` | `/stores/:storeId/warehouses` | `inventory.read` | Bounded deterministic store list with safe totals |
| `GET` | `/stores/:storeId/warehouses/:id` | `inventory.read` | Store-scoped warehouse detail |
| `POST` | `/stores/:storeId/warehouses` | `inventory.manage` | Create warehouse in selected store |
| `PATCH` | `/stores/:storeId/warehouses/:id` | `inventory.manage` | Edit current fields or activate/deactivate |
| `POST` | `/stores/:storeId/inventory/receipts` | `inventory.receive` | Existing canonical receipt path |

List defaults to 20 rows and caps at 100. Ordering is always `name ASC, id ASC`. Search is limited to name/code. Returned address data is allowlisted to `wilaya`, `commune`, and `addressLine`; raw JSON/provider metadata is not serialized.

## 5. Store and object isolation

- Every service query includes the authenticated `tenantId` and explicit route `storeId`.
- The selected store must be active and not deleted.
- Detail/update lookup includes warehouse ID, tenant ID, store ID, and `deletedAt: null`.
- Warehouse creation always assigns the authenticated tenant and route store; clients cannot submit either identity.
- Update DTOs contain no tenant/store field, so a warehouse cannot be moved between stores.
- Warehouse codes retain the existing tenant-wide uniqueness invariant.
- Inventory aggregates use only IDs obtained from the already scoped warehouse result.
- No first-store or first-warehouse fallback was introduced.
- Normal owner membership does not bypass `StoreAccessGuard`; existing platform-superadmin behavior was not changed.

## 6. Warehouse lifecycle and location behavior

The UI and service support active/inactive lifecycle without deleting historical evidence. `isActive=false` synchronizes `operationalStatus=INACTIVE`; reactivation synchronizes `ACTIVE`. New operations only select warehouses that are both active and operationally active through the existing inventory service.

The current JSON address field is intentionally narrow: Wilaya label, commune label, and address line. No courier/provider location IDs or credentials are stored in it. Structured address/location modeling remains deferred.

## 7. Dashboard UX

The dashboard adds `/dashboard/warehouses` and the Arabic navigation entry **المستودعات** adjacent to inventory. The page provides:

- immediate selected-store scope;
- loading, safe error/retry, permission-denied, empty, filtered, and paginated states;
- the required empty copy and **إنشاء مستودع** CTA;
- create/edit forms using only current schema fields;
- explicit activation/deactivation confirmation;
- canonical on-hand, available, reserved, damaged, return-inspection-pending, low-stock, and item-count summaries;
- a compact balance-distribution strip using existing semantic design tokens;
- links to inventory operations and product stock entry.

On store change, warehouse rows, pagination, search, filters, forms, selected records, dialogs, and mutation feedback are cleared. Late responses are ignored unless their store still matches the current store.

The product editor loads only active warehouses for the explicit selected store. One active warehouse may be preselected as a UI convenience; the API still receives its exact ID. With zero active warehouses, the form links to warehouse creation. The inventory page also links directly to warehouse management.

## 8. Inventory authority and evidence

No balance can be typed into warehouse creation/editing. Initial stock is entered only through the existing P1-13 receipt operation. That operation preserves:

- positive-quantity validation;
- active warehouse validation;
- same-store variant ownership;
- serializable transaction isolation;
- optimistic inventory versioning;
- canonical `onHand`/`available` updates;
- an `InventoryMovement` with type `PURCHASE`, before/after values, actor, reference, notes, and timestamp;
- existing audit logging.

Adjustments and transfers remain separate canonical operations. Movement history has no CRUD/edit surface. Return-inspection, damaged, picked, packed, and reserved values are never collapsed into sellable availability.

## 9. RBAC and security review

- Reads require `INVENTORY_READ`.
- Warehouse writes require `INVENTORY_MANAGE`.
- Receipts retain `INVENTORY_RECEIVE`; adjustments and transfers retain their existing dedicated permissions.
- Backend guards remain the final authority even when the UI displays an action.
- DTO validation bounds names, codes, descriptions, address fields, pagination, and filters.
- Invalid object/store identities fail closed with scoped not-found results.
- No raw Prisma warehouse, provider payload, secret, credential, customer PII, or inventory-counter mutation is exposed.
- No source path logs authorization headers, cookies, or location data as part of this batch.

## 10. Files changed

- `apps/api/src/modules/warehouses/dto/create-warehouse.dto.ts`
- `apps/api/src/modules/warehouses/dto/update-warehouse.dto.ts`
- `apps/api/src/modules/warehouses/dto/query-warehouse.dto.ts`
- `apps/api/src/modules/warehouses/warehouses.controller.ts`
- `apps/api/src/modules/warehouses/warehouses.service.ts`
- `apps/api/src/modules/warehouses/warehouses.controller.spec.ts`
- `apps/api/src/modules/warehouses/warehouses.service.spec.ts`
- `apps/web/src/app/dashboard/warehouses/page.tsx`
- `apps/web/src/components/operations/WarehouseOperations.tsx`
- `apps/web/src/components/operations/InventoryOperations.tsx`
- `apps/web/src/components/operations/OperationsPrimitives.tsx`
- `apps/web/src/components/products/ProductForm.tsx`
- `apps/web/src/lib/api/warehouses.ts`
- `apps/web/src/lib/design-system.ts`
- `docs/p1/P1-17-STORE-SCOPED-WAREHOUSE-MANAGEMENT.md`

## 11. Tests and validation

- Warehouse focused tests: 2 suites, 12/12 tests passed.
- Combined P1-17 regression: 10 suites, 76/76 tests passed (warehouses, `StoreAccessGuard`, stores, inventory operations, products, variant inventory authority, and storefront inventory behavior).
- Shared build: PASS.
- API production build: PASS.
- Web production build: PASS, with three pre-existing React hook dependency warnings outside P1-17.
- Prisma schema: unchanged; validation and migration status are recorded in final verification.
- `git diff --check`: PASS.

## 12. Manual local verification

Final local API/UI and owner-approved test-data evidence is recorded after the controlled smoke test. No direct SQL, seed, Prisma mutation, destructive database action, or automatic cleanup is used.

## 13. Prisma and database status

- Prisma schema changes: NONE.
- New migrations: NONE.
- Database migration application: NONE.
- Canonical local target for read-only verification: `localhost:5432 / amos_dev / public`.

## 14. Deferred work and remaining risks

- Structured normalized warehouse address/location references are deferred; current safe JSON labels are sufficient for this foundation.
- Warehouse capacity, zones/bins, barcode hardware, replenishment, supplier purchasing, advanced transfer workflows, and courier-account association UI are deferred.
- Fine-grained `warehouse.read/manage` permissions may be introduced later; current inventory permissions intentionally avoid a parallel RBAC model.
- Physical capacity is unknown, so the UI shows balance distribution, not a fabricated utilization percentage.
- No new HIGH or CRITICAL issue was found. The main operational risk is that an inactive warehouse may still hold balances; it remains visible and is excluded from new receipts rather than being silently deleted or reassigned.

## 15. Final verdict

`PENDING FINAL LOCAL VERIFICATION`
