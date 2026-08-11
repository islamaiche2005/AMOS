-- Batch 1A: additive operational state persistence.
-- Reviewed manual migration: Prisma create-only generation was unavailable because
-- the configured local development PostgreSQL instance was not running.

-- CreateEnum
CREATE TYPE "ConfirmationStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'ATTEMPTING', 'CONFIRMED', 'REJECTED', 'EXPIRED');
CREATE TYPE "FulfillmentStatus" AS ENUM ('UNALLOCATED', 'RESERVED', 'PICKING', 'PACKED', 'READY', 'RELEASED', 'CANCELLED');
CREATE TYPE "ReturnStatus" AS ENUM ('REQUESTED', 'IN_TRANSIT', 'RECEIVED', 'INSPECTED', 'RESTOCKED', 'DAMAGED', 'CLOSED', 'CANCELLED');
CREATE TYPE "ReturnDisposition" AS ENUM ('RESTOCK', 'DAMAGED', 'QUARANTINE', 'RETURN_TO_VENDOR', 'DISPOSE');
CREATE TYPE "CodStatus" AS ENUM ('COD_EXPECTED', 'COD_COLLECTED', 'COD_UNSETTLED', 'COD_READY_FOR_PAYOUT', 'COD_SETTLED', 'COD_VOIDED');

-- AlterTable: add compatibility fields without modifying legacy shipment status.
ALTER TABLE "shipments" ADD COLUMN "canonicalStatus" "ShipmentStatus";
ALTER TABLE "shipments" ADD COLUMN "providerRawStatus" TEXT;
ALTER TABLE "shipments" ADD COLUMN "providerRawStatusAt" TIMESTAMP(3);
UPDATE "shipments" SET "canonicalStatus" = "status" WHERE "canonicalStatus" IS NULL;
ALTER TABLE "shipments" ALTER COLUMN "canonicalStatus" SET NOT NULL;
ALTER TABLE "shipments" ALTER COLUMN "canonicalStatus" SET DEFAULT 'CREATED';

ALTER TABLE "shipment_status_history" ADD COLUMN "canonicalStatus" "ShipmentStatus";
ALTER TABLE "shipment_status_history" ADD COLUMN "providerRawStatus" TEXT;
ALTER TABLE "shipment_status_history" ADD COLUMN "payloadHash" TEXT;
ALTER TABLE "shipment_status_history" ADD COLUMN "eventId" TEXT;
UPDATE "shipment_status_history" SET "canonicalStatus" = "status" WHERE "canonicalStatus" IS NULL;

-- CreateTable
CREATE TABLE "order_confirmations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "ConfirmationStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_confirmations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "confirmation_attempts" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "confirmationId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "channel" TEXT,
    "notes" TEXT,
    "actorId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "confirmation_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order_fulfillments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "warehouseId" TEXT,
    "status" "FulfillmentStatus" NOT NULL DEFAULT 'UNALLOCATED',
    "reservedAt" TIMESTAMP(3),
    "pickedAt" TIMESTAMP(3),
    "packedAt" TIMESTAMP(3),
    "readyAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_fulfillments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order_returns" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "shipmentId" TEXT,
    "warehouseId" TEXT,
    "status" "ReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT,
    "receivedAt" TIMESTAMP(3),
    "inspectedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_returns_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order_return_items" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "disposition" "ReturnDisposition",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "order_return_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cod_settlements" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "shipmentId" TEXT,
    "status" "CodStatus" NOT NULL DEFAULT 'COD_EXPECTED',
    "expectedAmount" DECIMAL(15,2) NOT NULL,
    "collectedAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "courierFees" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "otherLogisticsFees" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "merchantSettlementDue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "actualPayout" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'DZD',
    "policyVersion" TEXT NOT NULL DEFAULT '1',
    "collectedAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "cod_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shipment_status_history_eventId_key" ON "shipment_status_history"("eventId");
CREATE INDEX "shipments_tenantId_canonicalStatus_idx" ON "shipments"("tenantId", "canonicalStatus");
CREATE UNIQUE INDEX "order_confirmations_orderId_key" ON "order_confirmations"("orderId");
CREATE INDEX "order_confirmations_tenantId_storeId_status_idx" ON "order_confirmations"("tenantId", "storeId", "status");
CREATE INDEX "order_confirmations_tenantId_createdAt_idx" ON "order_confirmations"("tenantId", "createdAt");
CREATE INDEX "confirmation_attempts_confirmationId_occurredAt_idx" ON "confirmation_attempts"("confirmationId", "occurredAt");
CREATE INDEX "confirmation_attempts_tenantId_storeId_occurredAt_idx" ON "confirmation_attempts"("tenantId", "storeId", "occurredAt");
CREATE UNIQUE INDEX "order_fulfillments_orderId_key" ON "order_fulfillments"("orderId");
CREATE INDEX "order_fulfillments_tenantId_storeId_status_idx" ON "order_fulfillments"("tenantId", "storeId", "status");
CREATE INDEX "order_fulfillments_warehouseId_status_idx" ON "order_fulfillments"("warehouseId", "status");
CREATE INDEX "order_returns_tenantId_storeId_status_idx" ON "order_returns"("tenantId", "storeId", "status");
CREATE INDEX "order_returns_orderId_idx" ON "order_returns"("orderId");
CREATE INDEX "order_returns_shipmentId_idx" ON "order_returns"("shipmentId");
CREATE UNIQUE INDEX "order_return_items_returnId_orderItemId_key" ON "order_return_items"("returnId", "orderItemId");
CREATE INDEX "order_return_items_variantId_idx" ON "order_return_items"("variantId");
CREATE UNIQUE INDEX "cod_settlements_orderId_key" ON "cod_settlements"("orderId");
CREATE INDEX "cod_settlements_tenantId_storeId_status_idx" ON "cod_settlements"("tenantId", "storeId", "status");
CREATE INDEX "cod_settlements_shipmentId_idx" ON "cod_settlements"("shipmentId");

-- AddForeignKey
ALTER TABLE "order_confirmations" ADD CONSTRAINT "order_confirmations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_confirmations" ADD CONSTRAINT "order_confirmations_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_confirmations" ADD CONSTRAINT "order_confirmations_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "confirmation_attempts" ADD CONSTRAINT "confirmation_attempts_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "confirmation_attempts" ADD CONSTRAINT "confirmation_attempts_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "confirmation_attempts" ADD CONSTRAINT "confirmation_attempts_confirmationId_fkey" FOREIGN KEY ("confirmationId") REFERENCES "order_confirmations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_fulfillments" ADD CONSTRAINT "order_fulfillments_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order_return_items" ADD CONSTRAINT "order_return_items_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "order_returns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_return_items" ADD CONSTRAINT "order_return_items_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_return_items" ADD CONSTRAINT "order_return_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cod_settlements" ADD CONSTRAINT "cod_settlements_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cod_settlements" ADD CONSTRAINT "cod_settlements_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cod_settlements" ADD CONSTRAINT "cod_settlements_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cod_settlements" ADD CONSTRAINT "cod_settlements_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
