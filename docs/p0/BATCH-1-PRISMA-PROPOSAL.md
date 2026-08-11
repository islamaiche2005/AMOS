# Batch 1 — Prisma Proposal (Design Only)

This is a proposed additive schema design. It does **not** modify `schema.prisma`, migrations, source code, or the database. `Order.status` remains unchanged throughout P0.

## Proposed enums

```prisma
enum ConfirmationStatus {
  NOT_REQUIRED
  PENDING
  ATTEMPTING
  CONFIRMED
  REJECTED
  EXPIRED
}

enum FulfillmentStatus {
  UNALLOCATED
  RESERVED
  PICKING
  PACKED
  READY
  RELEASED
  CANCELLED
}

enum ReturnStatus {
  REQUESTED
  IN_TRANSIT
  RECEIVED
  INSPECTED
  RESTOCKED
  DAMAGED
  CLOSED
  CANCELLED
}

enum ReturnDisposition {
  RESTOCK
  DAMAGED
  QUARANTINE
  RETURN_TO_VENDOR
  DISPOSE
}

enum CodStatus {
  COD_EXPECTED
  COD_COLLECTED
  COD_UNSETTLED
  COD_READY_FOR_PAYOUT
  COD_SETTLED
  COD_VOIDED
}

enum OutboxEventStatus {
  PENDING
  PROCESSING
  PROCESSED
  DEAD_LETTER
}

enum AppInstallationStatus {
  PENDING_CONFIGURATION
  ENABLED
  SUSPENDED
  FAILED
  UNINSTALLED
}

enum AppHealthStatus {
  UNKNOWN
  HEALTHY
  DEGRADED
  UNHEALTHY
}
```

## New additive models

### Confirmation

```prisma
model OrderConfirmation {
  id           String             @id @default(uuid())
  tenantId     String
  tenant       Tenant             @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId      String
  store        Store              @relation(fields: [storeId], references: [id], onDelete: Cascade)
  orderId      String             @unique
  order        Order              @relation(fields: [orderId], references: [id], onDelete: Cascade)
  status       ConfirmationStatus @default(PENDING)
  attemptCount Int                @default(0)
  lastAttemptAt DateTime?
  confirmedAt DateTime?
  rejectedAt  DateTime?
  reason      String?
  createdAt   DateTime            @default(now())
  updatedAt   DateTime            @updatedAt

  attempts ConfirmationAttempt[]

  @@index([tenantId, storeId, status])
  @@index([tenantId, createdAt])
  @@map("order_confirmations")
}

model ConfirmationAttempt {
  id             String            @id @default(uuid())
  tenantId       String
  tenant         Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId        String
  store          Store             @relation(fields: [storeId], references: [id], onDelete: Cascade)
  confirmationId String
  confirmation   OrderConfirmation @relation(fields: [confirmationId], references: [id], onDelete: Cascade)
  outcome        String
  channel        String?
  notes          String?
  actorId        String?
  actor          TenantMembership? @relation("ConfirmationAttemptActor", fields: [actorId], references: [id], onDelete: SetNull)
  occurredAt     DateTime          @default(now())
  createdAt      DateTime          @default(now())

  @@index([confirmationId, occurredAt])
  @@index([tenantId, storeId, occurredAt])
  @@map("confirmation_attempts")
}
```

### Fulfillment and returns

```prisma
model OrderFulfillment {
  id          String            @id @default(uuid())
  tenantId    String
  tenant      Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId     String
  store       Store             @relation(fields: [storeId], references: [id], onDelete: Cascade)
  orderId     String            @unique
  order       Order             @relation(fields: [orderId], references: [id], onDelete: Cascade)
  warehouseId String?
  warehouse   Warehouse?        @relation(fields: [warehouseId], references: [id], onDelete: SetNull)
  status      FulfillmentStatus @default(UNALLOCATED)
  reservedAt  DateTime?
  pickedAt    DateTime?
  packedAt    DateTime?
  readyAt     DateTime?
  releasedAt  DateTime?
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt

  @@index([tenantId, storeId, status])
  @@index([warehouseId, status])
  @@map("order_fulfillments")
}

model OrderReturn {
  id          String       @id @default(uuid())
  tenantId    String
  tenant      Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId     String
  store       Store        @relation(fields: [storeId], references: [id], onDelete: Cascade)
  orderId     String
  order       Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  shipmentId  String?
  shipment    Shipment?    @relation(fields: [shipmentId], references: [id], onDelete: SetNull)
  warehouseId String?
  warehouse   Warehouse?   @relation(fields: [warehouseId], references: [id], onDelete: SetNull)
  status      ReturnStatus @default(REQUESTED)
  receivedAt  DateTime?
  inspectedAt DateTime?
  closedAt    DateTime?
  reason      String?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  items OrderReturnItem[]

  @@index([tenantId, storeId, status])
  @@index([orderId])
  @@index([shipmentId])
  @@map("order_returns")
}

model OrderReturnItem {
  id          String            @id @default(uuid())
  returnId    String
  return      OrderReturn       @relation(fields: [returnId], references: [id], onDelete: Cascade)
  orderItemId String
  orderItem   OrderItem         @relation(fields: [orderItemId], references: [id], onDelete: Restrict)
  variantId   String
  variant     ProductVariant    @relation(fields: [variantId], references: [id], onDelete: Restrict)
  quantity    Int
  disposition ReturnDisposition?
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt

  @@unique([returnId, orderItemId])
  @@index([variantId])
  @@map("order_return_items")
}
```

### COD settlement and durable outbox

```prisma
model CodSettlement {
  id                String    @id @default(uuid())
  tenantId          String
  tenant            Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId           String
  store             Store     @relation(fields: [storeId], references: [id], onDelete: Cascade)
  orderId           String    @unique
  order             Order     @relation(fields: [orderId], references: [id], onDelete: Cascade)
  shipmentId        String?
  shipment          Shipment? @relation(fields: [shipmentId], references: [id], onDelete: SetNull)
  status            CodStatus @default(COD_EXPECTED)
  expectedAmount    Decimal   @db.Decimal(15, 2)
  collectedAmount   Decimal   @default(0) @db.Decimal(15, 2)
  courierFee        Decimal   @default(0) @db.Decimal(15, 2)
  otherLogisticsFee Decimal   @default(0) @db.Decimal(15, 2)
  merchantSettlement Decimal  @default(0) @db.Decimal(15, 2)
  actualPayout      Decimal   @default(0) @db.Decimal(15, 2)
  currency          String    @default("DZD")
  policyVersion     String    @default("1")
  collectedAt       DateTime?
  settledAt         DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  @@index([tenantId, storeId, status])
  @@index([shipmentId])
  @@map("cod_settlements")
}

model OutboxEvent {
  id            String           @id @default(uuid())
  tenantId      String
  tenant        Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId       String?
  store         Store?           @relation(fields: [storeId], references: [id], onDelete: SetNull)
  aggregateType String
  aggregateId   String
  eventType     String
  version       Int              @default(1)
  payload       Json
  payloadHash   String
  status        OutboxEventStatus @default(PENDING)
  attempts      Int              @default(0)
  availableAt   DateTime         @default(now())
  processedAt   DateTime?
  lastError     String?
  correlationId String?
  causationId   String?
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt

  @@index([status, availableAt])
  @@index([tenantId, storeId, createdAt])
  @@index([aggregateType, aggregateId, createdAt])
  @@index([correlationId])
  @@map("outbox_events")
}
```

### Minimal app runtime

```prisma
model AppDefinition {
  id        String   @id @default(uuid())
  key       String   @unique
  name      String
  version   String
  manifest  Json
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  installations AppInstallation[]

  @@index([isActive])
  @@map("app_definitions")
}

model AppInstallation {
  id              String                @id @default(uuid())
  tenantId        String
  tenant          Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  storeId         String?
  store           Store?                @relation(fields: [storeId], references: [id], onDelete: Cascade)
  appDefinitionId String
  appDefinition   AppDefinition         @relation(fields: [appDefinitionId], references: [id], onDelete: Restrict)
  version         String
  status          AppInstallationStatus @default(PENDING_CONFIGURATION)
  health          AppHealthStatus       @default(UNKNOWN)
  configuration   Json?
  installedAt     DateTime              @default(now())
  uninstalledAt   DateTime?
  createdAt       DateTime              @default(now())
  updatedAt       DateTime              @updatedAt

  permissionGrants AppPermissionGrant[]
  secretReferences AppSecretReference[]
  eventSubscriptions AppEventSubscription[]

  @@index([tenantId, storeId, status])
  @@index([appDefinitionId, status])
  @@map("app_installations")
}

model AppPermissionGrant {
  id             String          @id @default(uuid())
  installationId String
  installation   AppInstallation @relation(fields: [installationId], references: [id], onDelete: Cascade)
  permission     String
  grantedAt      DateTime        @default(now())
  revokedAt      DateTime?

  @@unique([installationId, permission])
  @@index([permission])
  @@map("app_permission_grants")
}

model AppSecretReference {
  id             String          @id @default(uuid())
  installationId String
  installation   AppInstallation @relation(fields: [installationId], references: [id], onDelete: Cascade)
  key            String
  encryptedValue String
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt
  rotatedAt      DateTime?

  @@unique([installationId, key])
  @@map("app_secret_references")
}

model AppEventSubscription {
  id             String          @id @default(uuid())
  installationId String
  installation   AppInstallation @relation(fields: [installationId], references: [id], onDelete: Cascade)
  eventType      String
  enabled        Boolean         @default(true)
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  @@unique([installationId, eventType])
  @@index([eventType, enabled])
  @@map("app_event_subscriptions")
}
```

## Existing-model relation and field additions

```prisma
// Add to Tenant
confirmations       OrderConfirmation[]
confirmationAttempts ConfirmationAttempt[]
fulfillments        OrderFulfillment[]
returns             OrderReturn[]
codSettlements      CodSettlement[]
outboxEvents        OutboxEvent[]
appInstallations    AppInstallation[]

// Add to Store
confirmations       OrderConfirmation[]
confirmationAttempts ConfirmationAttempt[]
fulfillments        OrderFulfillment[]
returns             OrderReturn[]
codSettlements      CodSettlement[]
outboxEvents        OutboxEvent[]
appInstallations    AppInstallation[]

// Add to Order
confirmation OrderConfirmation?
fulfillment  OrderFulfillment?
returns      OrderReturn[]
codSettlement CodSettlement?

// Add to Shipment
canonicalStatus     ShipmentStatus @default(CREATED)
providerRawStatus   String?
providerRawStatusAt DateTime?
returns             OrderReturn[]
codSettlements      CodSettlement[]

// Add to ShipmentStatusHistory
canonicalStatus  ShipmentStatus?
providerRawStatus String?
payloadHash      String?
eventId          String?
@@unique([eventId])

// Add to TenantMembership
confirmationAttempts ConfirmationAttempt[] @relation("ConfirmationAttemptActor")
```

The existing `Shipment.status` stays unchanged as the legacy shipment projection in Batch 1. `canonicalStatus` is the new authoritative field for new transitions; `providerRawStatus` is provider fact. `Inventory`, `InventoryReservation`, `InventoryMovement`, `OrderFinancial`, `Settlement`, integration and plugin foundations are reused without a second ledger or provider-specific models.

## A. Current model → proposed addition

| Current model | Proposed additive change |
|---|---|
| Order | relation-only additions; preserve `status` and `paymentStatus` |
| Shipment | `canonicalStatus`, `providerRawStatus`, `providerRawStatusAt`, relations |
| ShipmentStatusHistory | normalized/raw idempotency evidence fields |
| Tenant / Store / TenantMembership | relation-only additions |
| Inventory / reservation / movement | no structural change |
| Finance / settlement / integration | no destructive change; new CodSettlement/AppInstallation correlation |

## B. Legacy `Order.status` mapping

`PENDING_CONFIRMATION`→confirmation pending; `CONFIRMED`→confirmed + fulfillment unallocated/reserved; `PROCESSING/PACKED/READY_TO_SHIP`→fulfillment; `SHIPPED/IN_TRANSIT/DELIVERED`→shipment; `RETURN_*`→return; `CANCELLED`→commerce cancellation and reservation release. `DELIVERED` never maps to `COD_SETTLED`. Ambiguous historical values remain legacy evidence plus a migration note, never fabricated state facts.

## C. Exact migration order

1. Add enums. 2. Add tables without non-null backfill dependencies. 3. Add nullable Shipment raw/canonical fields and relation arrays. 4. Deploy dual-read services. 5. Create domain records lazily for new writes. 6. Backfill in batches with audit output. 7. Enable dual-write. 8. Compare projections. No field rename/drop in Batch 1.

## D. Data backfill

Backfill one OrderConfirmation/OrderFulfillment/CodSettlement only when legacy facts provide a non-ambiguous projection; historical return state remains requested/received only when evidence supports it. Initialize Shipment canonical state from existing `Shipment.status`, copy no provider raw status absent source evidence, and record backfill correlation/audit metadata. Reservations/movements are not recalculated automatically.

## E. Rollback

Disable new write paths via feature flags; keep legacy reads/writes; stop outbox worker; retain additive rows for forensic recovery; do not drop new tables in emergency rollback. Re-enable only after reconciliation.

## F. Authority

New state records and `Shipment.canonicalStatus` are authoritative for newly migrated transitions. `Order.status` and existing `Shipment.status` remain compatibility projections. Inventory quantities remain authoritative in existing Inventory/reservation/movement records. Existing finance ledger remains authoritative for accounting; CodSettlement is an operational projection.

## G. Batch 1 requirement classification

**Strictly required:** confirmation, fulfillment, return, CodSettlement, OutboxEvent, `Shipment` canonical/raw fields, minimal AppDefinition/AppInstallation/grant/secret/subscription persistence and relation fields.

**Deferable:** confirmation channel taxonomy, detailed return inspection checklist, provider payload body storage, app marketplace/billing/reviews, app UI-extension registry, financial posting-rule changes, any DHD-specific fields.

## Review counts

- New models: **12**.
- Extended existing models: **6** (`Tenant`, `Store`, `Order`, `Shipment`, `ShipmentStatusHistory`, `TenantMembership`).
- New enums: **8**.
- Destructive migration required: **No**.
- Highest-risk relation/index: `AppInstallation` active-installation uniqueness with nullable `storeId`; Prisma/PostgreSQL cannot express a portable partial unique constraint in the schema. Enforce one active install in the service transaction in Batch 1; defer a PostgreSQL partial unique index decision to migration review.
- Batch 1 status: **READY**, subject to owner approval of this proposal and the explicit nullable-store installation uniqueness policy.
