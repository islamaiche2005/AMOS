/*
  Warnings:

  - You are about to drop the column `deliveryCompanyId` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `trackingNumber` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the `delivery_companies` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `delivery_pricings` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[tenantId,storeId,source,externalReference]` on the table `orders` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `deliveryType` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `storeShippingProviderId` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Made the column `deliveryPrice` on table `orders` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('HOME', 'OFFICE');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PENDING', 'CREATED', 'IN_TRANSIT', 'DELIVERED', 'RETURNING', 'RETURNED', 'CANCELLED', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Permission" ADD VALUE 'SHIPPING_VIEW';
ALTER TYPE "Permission" ADD VALUE 'SHIPPING_MANAGE';
ALTER TYPE "Permission" ADD VALUE 'SHIPPING_RATES_MANAGE';
ALTER TYPE "Permission" ADD VALUE 'SHIPMENTS_VIEW';
ALTER TYPE "Permission" ADD VALUE 'SHIPMENTS_CREATE';
ALTER TYPE "Permission" ADD VALUE 'SHIPMENTS_UPDATE_STATUS';

-- DropForeignKey
ALTER TABLE "delivery_companies" DROP CONSTRAINT "delivery_companies_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "delivery_pricings" DROP CONSTRAINT "delivery_pricings_deliveryCompanyId_fkey";

-- DropForeignKey
ALTER TABLE "delivery_pricings" DROP CONSTRAINT "delivery_pricings_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "delivery_pricings" DROP CONSTRAINT "delivery_pricings_wilayaId_fkey";

-- DropForeignKey
ALTER TABLE "orders" DROP CONSTRAINT "orders_deliveryCompanyId_fkey";

-- AlterTable
ALTER TABLE "orders" DROP COLUMN "deliveryCompanyId",
DROP COLUMN "trackingNumber",
ADD COLUMN     "deliveryType" "DeliveryType" NOT NULL,
ADD COLUMN     "storeShippingProviderId" TEXT NOT NULL,
ALTER COLUMN "deliveryPrice" SET NOT NULL;

-- DropTable
DROP TABLE "delivery_companies";

-- DropTable
DROP TABLE "delivery_pricings";

-- CreateTable
CREATE TABLE "shipping_providers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_shipping_providers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "shippingProviderId" TEXT NOT NULL,
    "displayName" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "settings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_shipping_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipping_rates" (
    "id" TEXT NOT NULL,
    "storeShippingProviderId" TEXT NOT NULL,
    "wilayaId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "homeDeliveryPrice" DECIMAL(10,2) NOT NULL,
    "officeDeliveryPrice" DECIMAL(10,2) NOT NULL,
    "homeDeliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "officeDeliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "storeShippingProviderId" TEXT NOT NULL,
    "trackingNumber" TEXT,
    "externalShipmentId" TEXT,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PENDING',
    "deliveryType" "DeliveryType" NOT NULL,
    "deliveryPrice" DECIMAL(10,2) NOT NULL,
    "recipientNameSnapshot" TEXT NOT NULL,
    "recipientPhoneSnapshot" TEXT NOT NULL,
    "addressSnapshot" TEXT NOT NULL,
    "wilayaSnapshot" JSONB NOT NULL,
    "providerSnapshot" JSONB NOT NULL,
    "metadata" JSONB,
    "shippedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "returnedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_status_history" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "fromStatus" "ShipmentStatus",
    "toStatus" "ShipmentStatus" NOT NULL,
    "note" TEXT,
    "changedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shipping_providers_code_key" ON "shipping_providers"("code");

-- CreateIndex
CREATE INDEX "store_shipping_providers_tenantId_idx" ON "store_shipping_providers"("tenantId");

-- CreateIndex
CREATE INDEX "store_shipping_providers_storeId_idx" ON "store_shipping_providers"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "store_shipping_providers_storeId_shippingProviderId_key" ON "store_shipping_providers"("storeId", "shippingProviderId");

-- CreateIndex
CREATE INDEX "shipping_rates_tenantId_idx" ON "shipping_rates"("tenantId");

-- CreateIndex
CREATE INDEX "shipping_rates_storeId_idx" ON "shipping_rates"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "shipping_rates_storeShippingProviderId_wilayaId_key" ON "shipping_rates"("storeShippingProviderId", "wilayaId");

-- CreateIndex
CREATE INDEX "shipments_tenantId_idx" ON "shipments"("tenantId");

-- CreateIndex
CREATE INDEX "shipments_storeId_idx" ON "shipments"("storeId");

-- CreateIndex
CREATE INDEX "shipments_orderId_idx" ON "shipments"("orderId");

-- CreateIndex
CREATE INDEX "shipment_status_history_shipmentId_idx" ON "shipment_status_history"("shipmentId");


-- AddForeignKey
ALTER TABLE "store_shipping_providers" ADD CONSTRAINT "store_shipping_providers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_shipping_providers" ADD CONSTRAINT "store_shipping_providers_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_shipping_providers" ADD CONSTRAINT "store_shipping_providers_shippingProviderId_fkey" FOREIGN KEY ("shippingProviderId") REFERENCES "shipping_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_storeShippingProviderId_fkey" FOREIGN KEY ("storeShippingProviderId") REFERENCES "store_shipping_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_storeShippingProviderId_fkey" FOREIGN KEY ("storeShippingProviderId") REFERENCES "store_shipping_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_status_history" ADD CONSTRAINT "shipment_status_history_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_storeShippingProviderId_fkey" FOREIGN KEY ("storeShippingProviderId") REFERENCES "store_shipping_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Add CHECK constraints for pricing
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_price_check" CHECK ("homeDeliveryPrice" >= 0 AND "officeDeliveryPrice" >= 0);
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_price_check" CHECK ("deliveryPrice" >= 0);

-- Enforce maximum of one active shipment per order (Concurrency protection)
CREATE UNIQUE INDEX "idx_shipments_active_order" ON "shipments"("orderId") WHERE "status" IN ('PENDING', 'CREATED', 'IN_TRANSIT', 'RETURNING');

-- Enforce tracking number uniqueness per provider (where not null)
CREATE UNIQUE INDEX "idx_shipments_unique_tracking" ON "shipments"("storeShippingProviderId", "trackingNumber") WHERE "trackingNumber" IS NOT NULL;

-- Enforce external shipment ID uniqueness per provider (where not null)
CREATE UNIQUE INDEX "idx_shipments_unique_external" ON "shipments"("storeShippingProviderId", "externalShipmentId") WHERE "externalShipmentId" IS NOT NULL;

-- Seed the initial MANUAL shipping provider with a stable canonical UUID
INSERT INTO "shipping_providers" ("id", "code", "name", "isActive", "createdAt", "updatedAt") 
VALUES ('00000000-0000-0000-0000-000000000001', 'MANUAL', 'Manual Shipping', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
