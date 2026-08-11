# Batch 0.5 — Blocker Resolution

## 1. Exact additive model proposal

| Area | Suggested additive model / extension | Scope, relations and constraints | Compatibility purpose |
|---|---|---|---|
| Confirmation | **NEW** `OrderConfirmation` (`id`, `tenantId`, `storeId`, `orderId` unique, `status`, `attemptCount=0`, `lastAttemptAt?`, `confirmedAt?`, `rejectedAt?`, `reason?`, timestamps) | `ConfirmationStatus`: `NOT_REQUIRED`, `PENDING`, `ATTEMPTING`, `CONFIRMED`, `REJECTED`, `EXPIRED`; `@@unique([orderId])`, indexes tenant/store/status | Move confirmation out of `Order.status`. |
| Confirmation audit | **NEW** `ConfirmationAttempt` (`tenantId`, `storeId`, `confirmationId`, `outcome`, `channel?`, `notes?`, `actorId?`, `occurredAt`) | index confirmation/time and tenant/store/time | preserves team evidence without changing order history. |
| Fulfillment | **NEW** `OrderFulfillment` (`tenantId`, `storeId`, `orderId` unique, `warehouseId?`, `status`, `reservedAt?`, `pickedAt?`, `packedAt?`, `readyAt?`, `releasedAt?`) | `FulfillmentStatus`: `UNALLOCATED`, `RESERVED`, `PICKING`, `PACKED`, `READY`, `RELEASED`, `CANCELLED`; indexes tenant/store/status, warehouse | correlates existing reservations/movements; does not duplicate inventory. |
| Shipment | **EXTEND** `Shipment` with `canonicalStatus` (default `CREATED`), `providerRawStatus?`, `providerRawStatusAt?` | retain existing `status` as legacy/projection in P0; index tenant/canonicalStatus | preserve provider fact and progressive canonical migration. |
| Shipment history | **EXTEND** `ShipmentStatusHistory` with `canonicalStatus?`, `providerRawStatus?`, `payloadHash?`, `eventId?` unique nullable | source remains; index shipment/occurredAt | audit normalized/raw mapping idempotently. |
| COD | **NEW** `CodSettlement` (`tenantId`, `storeId`, `orderId` unique, `shipmentId?`, `status`, `expectedAmount`, `collectedAmount=0`, `courierFee=0`, `otherLogisticsFee=0`, `merchantSettlement=0`, `actualPayout=0`, `policyVersion`, timestamps) | `CodStatus`: `COD_EXPECTED`, `COD_COLLECTED`, `COD_UNSETTLED`, `COD_READY_FOR_PAYOUT`, `COD_SETTLED`; indexes tenant/store/status | complements existing `Payment`, `OrderFinancial`, `Settlement`; no formula replacement. |
| Return | **NEW** `OrderReturn` (`tenantId`, `storeId`, `orderId`, `shipmentId?`, `warehouseId?`, `status`, `receivedAt?`, `inspectedAt?`, `disposition?`, timestamps) | `ReturnStatus`: `NONE`, `REQUESTED`, `IN_TRANSIT`, `RECEIVED`, `INSPECTED`, `RESTOCKED`, `DAMAGED`, `CLOSED`; index tenant/store/status | makes receiving/inspection explicit before stock becomes available. |
| Return lines | **NEW** `ReturnItem` (`returnId`, `orderItemId`, `variantId`, `quantity`, `disposition?`) | unique return/orderItem; inventory movement reference uses return ID | granular restock/damage outcome. |
| Outbox | **NEW** `OutboxEvent` (`id` UUID, `tenantId`, `storeId?`, `aggregateType`, `aggregateId`, `eventType`, `version=1`, `payload Json`, `status`, `attempts=0`, `availableAt`, `processedAt?`, `lastError?`, `correlationId?`, `causationId?`, timestamps) | `OutboxStatus`: `PENDING`, `PROCESSING`, `PROCESSED`, `DEAD_LETTER`; unique `id`; indexes status/availableAt and tenant/aggregate | durable integration boundary. |
| Apps | **NEW** `AppDefinition` (key unique, name, manifest Json, version, active), `AppInstallation` (tenant/store nullable scope, definitionId, enabled, health, configuration Json, installedAt, uninstalledAt), `AppPermissionGrant`, `AppSecretReference`, `AppEventSubscription` | Installation unique tenant/store/definition while active; secret stores encrypted reference/ciphertext only; indexes tenant/store/enabled | persists minimum runtime over existing SDK/contracts. |

`Order.status` and all existing models remain unchanged in P0. Additive tables carry `tenantId`; store-scoped operational records carry non-null `storeId` except an explicitly tenant-wide app installation.

## 2. Legacy `Order.status` compatibility

**Authority:** during P0, new domain records are authoritative for new writes; legacy `Order.status` remains the public compatibility projection.

| Legacy status | New projection | Ambiguity |
|---|---|---|
| `NEW`, `DRAFT`, `PENDING` | commerce draft/placed; confirmation pending as applicable | source intent may be unavailable |
| `PENDING_CONFIRMATION` | confirmation pending | direct |
| `CONFIRMED` | confirmation confirmed + fulfillment unallocated/reserved | fulfillment timing unknown |
| `PROCESSING`, `PACKED`, `READY_TO_SHIP` | fulfillment picking/packed/ready | direct only after new state exists |
| `SHIPPED`, `IN_TRANSIT`, `DELIVERED` | shipment canonical progression | raw provider status retained; delivered is not COD settled |
| `RETURN_REQUESTED`, `RETURNED` | return requested/received-or-closed | historical `RETURNED` inspection disposition unknown |
| `CANCELLED`, `FAILED` | commerce cancelled / legacy failure note | reason-specific semantics require migration policy |

Dual write occurs inside a transaction for supported new transition services. Dual read prefers new state, falls back to mapped legacy state, and returns both when they diverge. Cutover requires backfill reconciliation, no unresolved divergence, consumer migration, and owner approval. No legacy data is silently discarded.

## 3. Inventory effect ownership

[AMOS_EXISTING] `Inventory`, `InventoryReservation`, `InventoryMovement`, transfer and adjustment models exist. `OrdersService.updateStatus` currently reserves/releases based on mixed order status.

- Order creation / allocation: new Fulfillment service calls existing reservation repository/service; create reservation, increase reserved, do not decrease on-hand.
- Cancellation or confirmation refusal: Fulfillment service releases the existing reservation.
- Pick/ship handoff: Fulfillment service calls existing movement architecture to consume reserved stock and links movement `referenceType/referenceId` to fulfillment/shipment.
- Return arrival: Returns service records `RECEIVED`; no sellable increment.
- Inspection: Returns service appends existing inventory movement/adjustment; only approved `RESTOCKED` increases available, `DAMAGED` increases damaged. No automatic restock.

## 4. Generic courier foundation

**Mandatory:** `getCapabilities()`, `validateConnection()`, `createShipment()`, `getShipment()` or `trackShipment()`, `normalizeStatus()`; `verifyWebhook()` only if `webhooks=true`.

**Optional:** geography, offices, pricing/quotes, bulk creation, cancel, labels, returns, payments/payouts, pickup scheduling.

**Provider extension:** exchange/recovery, fragile, custom service modes, raw field schemas and webhook signature scheme. `getCapabilities()` returns booleans/metadata (for example `createShipment`, `tracking`, `pricing`, `offices`, `labels`) so core never calls an unsupported feature.

## 5. DHD provider blockers

Before any DHD adapter: official API documentation; authentication method; sandbox/test credentials; create/tracking/webhook schemas; verification/signature behavior; full status list; error model; rate limits; documented idempotency; geography/office and price endpoint availability. No secret values belong in code or documentation.

## 6. Minimum outbox behavior

Write outbox event in the same transaction as state/movement/COD/app change. At-least-once worker delivery; consumers deduplicate by event ID; aggregate ordering is best effort per aggregate; retry with exponential backoff via `availableAt`; terminal failures become dead-lettered with `lastError`; retain processed events for a defined audit/replay period, then archive/purge by policy.

## 7. Minimum app runtime

P0 includes definition, installation, explicit scope/grants, encrypted secret references, configuration, version, enabled/health, install/uninstall timestamps and event subscriptions. It excludes marketplace, discovery, billing, reviews and revenue sharing.

## 8. Tenant/store P0 fix list

| Area | Risk | P0 fix | Data impact |
|---|---|---|---|
| Order transitions | mixed status can trigger inventory across scope | require tenant/store/order triple in transition service | none/additive history |
| Shipment webhooks | raw provider payload may not identify store safely | resolve provider account → installation → tenant/store before mutation | installation reference |
| Integration credentials | current connectors are tenant-owned, not necessarily store-scoped | add optional installation/store binding; reject ambiguous credential selection | additive nullable relation |
| App installation | no persisted scope confirmed | store explicit tenant/store grants | new models |
| Finance/COD | settlement may be tenant-level while order is store-level | retain order/store reference in COD projection and queries | new model |
| First-store fallback | unsafe if any service picks arbitrary store | prohibit in P0 services; require explicit store or verified default policy | no migration |

## 9. Revised Batch 1

**Scope:** additive state persistence, legacy compatibility projection, outbox foundation, state-transition skeletons, and required tenant/store corrections. **Excludes:** DHD/provider implementation, checkout redesign, marketplace, and destructive refactors.

**READY for generic Batch 1**, contingent on reviewing/approving this exact additive schema proposal. DHD remains separately blocked by its contract list.
