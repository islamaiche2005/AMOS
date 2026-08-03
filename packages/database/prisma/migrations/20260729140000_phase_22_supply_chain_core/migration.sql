-- CreateEnum
CREATE TYPE "WarehouseOperationalStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'INACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "InventoryStatus" AS ENUM ('HEALTHY', 'LOW_STOCK', 'OUT_OF_STOCK');

-- CreateEnum
CREATE TYPE "InventoryReferenceType" AS ENUM ('ORDER', 'TRANSFER', 'PURCHASE', 'RETURN', 'ADJUSTMENT', 'COUNT', 'SYSTEM', 'MANUAL');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'PICKING', 'PACKED', 'IN_TRANSIT', 'RECEIVED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('CREATED', 'CONFIRMED', 'RELEASED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('DZD', 'USD', 'EUR', 'GBP');

-- AlterEnum
BEGIN;
CREATE TYPE "MovementType_new" AS ENUM ('INITIAL', 'PURCHASE', 'SALE', 'RETURN', 'TRANSFER_OUT', 'TRANSFER_IN', 'RESERVATION', 'RELEASE', 'ADJUSTMENT', 'DAMAGE', 'CYCLE_COUNT', 'CORRECTION');
ALTER TABLE "stock_movements" ALTER COLUMN "type" TYPE "MovementType_new" USING ("type"::text::"MovementType_new");
ALTER TYPE "MovementType" RENAME TO "MovementType_old";
ALTER TYPE "MovementType_new" RENAME TO "MovementType";
DROP TYPE "public"."MovementType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "WarehouseType_new" AS ENUM ('MAIN', 'RETAIL', 'SUPPLIER', 'RETURNS', 'TRANSIT');
ALTER TABLE "public"."warehouses" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "warehouses" ALTER COLUMN "type" TYPE "WarehouseType_new" USING ("type"::text::"WarehouseType_new");
ALTER TYPE "WarehouseType" RENAME TO "WarehouseType_old";
ALTER TYPE "WarehouseType_new" RENAME TO "WarehouseType";
DROP TYPE "public"."WarehouseType_old";
ALTER TABLE "warehouses" ALTER COLUMN "type" SET DEFAULT 'MAIN';
COMMIT;

-- DropForeignKey
ALTER TABLE "inventory_reservations" DROP CONSTRAINT "inventory_reservations_createdByMembershipId_fkey";

-- DropForeignKey
ALTER TABLE "stock_movements" DROP CONSTRAINT "stock_movements_createdByMembershipId_fkey";

-- DropIndex
DROP INDEX "inventory_reservations_referenceId_idx";

-- DropIndex
DROP INDEX "stock_movements_createdAt_idx";

-- AlterTable
ALTER TABLE "inventory" DROP COLUMN "availableStock",
DROP COLUMN "physicalStock",
DROP COLUMN "reservedStock",
ADD COLUMN     "allocated" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "available" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "damaged" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "incoming" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastCountAt" TIMESTAMP(3),
ADD COLUMN     "lastMovementAt" TIMESTAMP(3),
ADD COLUMN     "maxStockLevel" INTEGER,
ADD COLUMN     "minStockLevel" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "onHand" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reorderPoint" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reserved" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "returned" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "transit" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
DROP COLUMN "status",
ADD COLUMN     "status" "InventoryStatus" NOT NULL DEFAULT 'OUT_OF_STOCK';

-- AlterTable
ALTER TABLE "inventory_adjustments" DROP COLUMN "reason",
ADD COLUMN     "reason" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "inventory_reservations" DROP COLUMN "createdByMembershipId",
DROP COLUMN "isCommitted",
ADD COLUMN     "actorId" TEXT,
ADD COLUMN     "referenceType" "InventoryReferenceType" NOT NULL,
ADD COLUMN     "status" "ReservationStatus" NOT NULL DEFAULT 'CREATED';

-- AlterTable
ALTER TABLE "stock_movements" DROP COLUMN "createdAt",
DROP COLUMN "createdByMembershipId",
ADD COLUMN     "actorId" TEXT,
ADD COLUMN     "currency" "CurrencyCode",
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "quantityAfter" INTEGER NOT NULL,
ADD COLUMN     "quantityBefore" INTEGER NOT NULL,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "referenceType" "InventoryReferenceType" NOT NULL,
ADD COLUMN     "sequenceNumber" BIGINT NOT NULL,
ADD COLUMN     "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "unitCost" DECIMAL(10,2),
ADD COLUMN     "variantId" TEXT NOT NULL,
ADD COLUMN     "warehouseId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "warehouses" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedBy" TEXT,
ADD COLUMN     "operationalStatus" "WarehouseOperationalStatus" NOT NULL DEFAULT 'ACTIVE';

-- DropEnum
DROP TYPE "AdjustmentReason";

-- DropEnum
DROP TYPE "ReservationAction";

-- CreateTable
CREATE TABLE "inventory_transfers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sourceWarehouseId" TEXT NOT NULL,
    "destinationWarehouseId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'DRAFT',
    "reference" TEXT,
    "expectedArrivalAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "createdBy" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "receivedBy" TEXT,
    "receivedAt" TIMESTAMP(3),
    "completedBy" TEXT,
    "completedAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_transfers_tenantId_idx" ON "inventory_transfers"("tenantId");

-- CreateIndex
CREATE INDEX "inventory_transfers_sourceWarehouseId_idx" ON "inventory_transfers"("sourceWarehouseId");

-- CreateIndex
CREATE INDEX "inventory_transfers_destinationWarehouseId_idx" ON "inventory_transfers"("destinationWarehouseId");

-- CreateIndex
CREATE INDEX "inventory_tenantId_warehouseId_idx" ON "inventory"("tenantId", "warehouseId");

-- CreateIndex
CREATE INDEX "inventory_tenantId_productVariantId_idx" ON "inventory"("tenantId", "productVariantId");

-- CreateIndex
CREATE INDEX "inventory_reservations_referenceType_referenceId_idx" ON "inventory_reservations"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "stock_movements_warehouseId_idx" ON "stock_movements"("warehouseId");

-- CreateIndex
CREATE INDEX "stock_movements_timestamp_idx" ON "stock_movements"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_tenantId_code_key" ON "warehouses"("tenantId", "code");

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_sourceWarehouseId_fkey" FOREIGN KEY ("sourceWarehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_destinationWarehouseId_fkey" FOREIGN KEY ("destinationWarehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_receivedBy_fkey" FOREIGN KEY ("receivedBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_completedBy_fkey" FOREIGN KEY ("completedBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_cancelledBy_fkey" FOREIGN KEY ("cancelledBy") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "tenant_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

