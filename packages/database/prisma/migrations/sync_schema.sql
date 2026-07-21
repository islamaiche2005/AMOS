-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- CreateEnum


-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.

























-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "barcode" TEXT,
ADD COLUMN     "costPrice" DECIMAL(10,2),
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'DZD',
ADD COLUMN     "sku" TEXT,
ADD COLUMN     "variantName" TEXT,
ALTER COLUMN "productId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'DZD',
ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "shippingCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "total" DECIMAL(10,2) NOT NULL DEFAULT 0,
ALTER COLUMN "status" SET DEFAULT 'DRAFT',
ALTER COLUMN "deliveryType" DROP NOT NULL,
ALTER COLUMN "storeShippingProviderId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "product_variants" ADD COLUMN     "defaultLowStockThreshold" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "height" DECIMAL(8,2),
ADD COLUMN     "isDigital" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isSubscription" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "length" DECIMAL(8,2),
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "requiresShipping" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "weight" DECIMAL(8,3),
ADD COLUMN     "width" DECIMAL(8,2),
ALTER COLUMN "price" SET NOT NULL;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "brandId" TEXT,
ADD COLUMN     "canonicalUrl" TEXT,
ADD COLUMN     "categoryId" TEXT,
ADD COLUMN     "metaDescription" TEXT,
ADD COLUMN     "metaTitle" TEXT,
ADD COLUMN     "ogDescription" TEXT,
ADD COLUMN     "ogImage" TEXT,
ADD COLUMN     "ogTitle" TEXT,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "twitterDescription" TEXT,
ADD COLUMN     "twitterImage" TEXT,
ADD COLUMN     "twitterTitle" TEXT,
ADD COLUMN     "visibility" "ProductVisibility" NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "shipment_status_history" ADD COLUMN     "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "reportedBy" TEXT,
ADD COLUMN     "source" "ShipmentSource" NOT NULL DEFAULT 'SYSTEM',
ADD COLUMN     "status" "ShipmentStatus" NOT NULL DEFAULT 'CREATED';

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "codAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "courierAccountId" TEXT,
ADD COLUMN     "insuranceFee" DECIMAL(10,2),
ADD COLUMN     "insuranceStatus" "InsuranceStatus" NOT NULL DEFAULT 'UNINSURED',
ADD COLUMN     "insuredValue" DECIMAL(10,2),
ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isCod" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "manualOverrideBy" TEXT,
ADD COLUMN     "manualOverrideReason" TEXT,
ADD COLUMN     "overriddenAt" TIMESTAMP(3),
ADD COLUMN     "providerId" TEXT,
ADD COLUMN     "warehouseId" TEXT,
ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "stock_movements" ADD COLUMN     "inventoryId" TEXT,
ALTER COLUMN     "type" TYPE "MovementType" USING "type"::text::"MovementType",
ALTER COLUMN     "type" SET DEFAULT 'ADJUSTMENT';

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "inventoryEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "warehouses" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "type" "WarehouseType" NOT NULL DEFAULT 'MAIN',
ALTER COLUMN "storeId" DROP NOT NULL;




-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "parentId" TEXT,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "canonicalUrl" TEXT,
    "ogTitle" TEXT,
    "ogDescription" TEXT,
    "ogImage" TEXT,
    "twitterTitle" TEXT,
    "twitterDescription" TEXT,
    "twitterImage" TEXT,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brands" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "description" TEXT,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collections" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "isSmart" BOOLEAN NOT NULL DEFAULT false,
    "ruleSet" JSONB,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "canonicalUrl" TEXT,
    "ogTitle" TEXT,
    "ogDescription" TEXT,
    "ogImage" TEXT,
    "twitterTitle" TEXT,
    "twitterDescription" TEXT,
    "twitterImage" TEXT,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_collections" (
    "productId" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_collections_pkey" PRIMARY KEY ("productId","collectionId")
);

-- CreateTable
CREATE TABLE "product_tags" (
    "productId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "product_tags_pkey" PRIMARY KEY ("productId","tagId")
);

-- CreateTable
CREATE TABLE "attributes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'text',
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribute_values" (
    "id" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "meta" TEXT,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attribute_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "variant_attribute_values" (
    "variantId" TEXT NOT NULL,
    "attributeValueId" TEXT NOT NULL,

    CONSTRAINT "variant_attribute_values_pkey" PRIMARY KEY ("variantId","attributeValueId")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "email" TEXT,
    "phonePrimary" TEXT NOT NULL,
    "phoneSecondary" TEXT,
    "totalSpent" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "orderCount" INTEGER NOT NULL DEFAULT 0,
    "successfulOrders" INTEGER NOT NULL DEFAULT 0,
    "returnedOrders" INTEGER NOT NULL DEFAULT 0,
    "cancelledOrders" INTEGER NOT NULL DEFAULT 0,
    "deliveryRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "lastOrderAt" TIMESTAMP(3),
    "tags" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_addresses" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "label" TEXT,
    "recipientName" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT NOT NULL,
    "wilayaId" TEXT NOT NULL,
    "communeId" TEXT,
    "postalCode" TEXT,
    "deliveryInstructions" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_addresses" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerPhoneRaw" TEXT NOT NULL,
    "customerPhone2" TEXT,
    "address" TEXT NOT NULL,
    "deliveryInstructions" TEXT,
    "wilayaId" TEXT NOT NULL,
    "communeId" TEXT,
    "postalCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_notes" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "membershipId" TEXT,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "productVariantId" TEXT NOT NULL,
    "physicalStock" INTEGER NOT NULL DEFAULT 0,
    "reservedStock" INTEGER NOT NULL DEFAULT 0,
    "availableStock" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'OUT_OF_STOCK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_reservations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "inventoryId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "referenceId" TEXT NOT NULL,
    "isCommitted" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "createdByMembershipId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_adjustments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "inventoryId" TEXT NOT NULL,
    "reason" "AdjustmentReason" NOT NULL,
    "quantityChange" INTEGER NOT NULL,
    "note" TEXT,
    "createdByMembershipId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'DZD',
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "capturedAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "refundedAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "netCapturedAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "outstandingAmount" DECIMAL(10,2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "direction" "TransactionDirection" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'DZD',
    "exchangeRate" DECIMAL(10,4),
    "status" "TransactionStatus" NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "reference" TEXT,
    "gatewayResponse" JSONB,
    "metadata" JSONB,
    "reason" TEXT,
    "notes" TEXT,
    "createdBy" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_packages" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "packageNumber" INTEGER NOT NULL,
    "weight" DECIMAL(10,3),
    "length" DECIMAL(10,2),
    "width" DECIMAL(10,2),
    "height" DECIMAL(10,2),
    "volumetricWeight" DECIMAL(10,3),
    "barcode" TEXT,
    "qrCode" TEXT,
    "labelUrl" TEXT,
    "trackingNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_items" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "shipmentPackageId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "productVariantId" TEXT,
    "skuSnapshot" TEXT NOT NULL,
    "productNameSnapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "shipment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_address_snapshots" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "alternatePhone" TEXT,
    "wilaya" TEXT NOT NULL,
    "commune" TEXT NOT NULL,
    "postalCode" TEXT,
    "address" TEXT NOT NULL,
    "gpsLatitude" DECIMAL(10,7),
    "gpsLongitude" DECIMAL(10,7),
    "deliveryInstructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_address_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_selection_rules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "warehouseId" TEXT,
    "wilaya" TEXT,
    "commune" TEXT,
    "productCategoryId" TEXT,
    "minWeight" DECIMAL(10,3),
    "maxWeight" DECIMAL(10,3),
    "volumetricWeight" DECIMAL(10,3),
    "isCod" BOOLEAN,
    "isExpress" BOOLEAN,
    "customerPreference" TEXT,
    "providerId" TEXT,
    "providerPriority" INTEGER,
    "historicalSuccessRate" DECIMAL(5,2),
    "historicalReturnRate" DECIMAL(5,2),
    "slaWeight" INTEGER,
    "manualPriority" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carrier_selection_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipping_pricing_rules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "providerId" TEXT,
    "warehouseId" TEXT,
    "wilaya" TEXT,
    "commune" TEXT,
    "productCategoryId" TEXT,
    "minWeight" DECIMAL(10,3),
    "maxWeight" DECIMAL(10,3),
    "volumetricWeight" DECIMAL(10,3),
    "basePrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "codFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "insuranceFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "surcharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "fuelSurcharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remoteAreaFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "calculationStrategy" "PricingCalculationStrategy" NOT NULL DEFAULT 'FLAT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_pricing_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipping_quote_snapshots" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "providerId" TEXT,
    "warehouseId" TEXT,
    "pricingRuleId" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'DZD',
    "weight" DECIMAL(10,3),
    "volumetricWeight" DECIMAL(10,3),
    "basePrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "codFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "insuranceFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "fuelSurcharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remoteAreaFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "finalPrice" DECIMAL(10,2) NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pricingRuleVersion" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "shipping_quote_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_providers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "website" TEXT,
    "apiBaseUrl" TEXT,
    "documentationUrl" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courier_accounts" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "warehouseId" TEXT,
    "name" TEXT NOT NULL,
    "accountNumber" TEXT,
    "apiCredentials" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courier_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_capabilities" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "supportsCOD" BOOLEAN NOT NULL DEFAULT false,
    "supportsInsurance" BOOLEAN NOT NULL DEFAULT false,
    "supportsInternational" BOOLEAN NOT NULL DEFAULT false,
    "supportsBulkPickup" BOOLEAN NOT NULL DEFAULT false,
    "supportsReverseLogistics" BOOLEAN NOT NULL DEFAULT false,
    "supportsQRCode" BOOLEAN NOT NULL DEFAULT false,
    "supportsExpress" BOOLEAN NOT NULL DEFAULT false,
    "supportsScheduledDelivery" BOOLEAN NOT NULL DEFAULT false,
    "supportsMultiPackage" BOOLEAN NOT NULL DEFAULT false,
    "supportsTrackingWebhook" BOOLEAN NOT NULL DEFAULT false,
    "supportsLabelGeneration" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_capabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_timeline_events" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "providerEventId" TEXT,
    "eventSource" "TimelineEventSource" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_timeline_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_notes" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "userId" TEXT,
    "type" "ShipmentNoteType" NOT NULL,
    "note" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_slas" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "expectedPickupAt" TIMESTAMP(3),
    "expectedDeliveryAt" TIMESTAMP(3),
    "actualPickupAt" TIMESTAMP(3),
    "actualDeliveryAt" TIMESTAMP(3),
    "pickupBreached" BOOLEAN NOT NULL DEFAULT false,
    "deliveryBreached" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_slas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_sync_jobs" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "jobType" "ShipmentSyncJobType" NOT NULL,
    "status" "ShipmentSyncJobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "nextRetryAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipment_sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_delivery_logs" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT,
    "externalEventId" TEXT,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "signature" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_delivery_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- Add dummy warehouse and inventory if they don't exist for backfilling
INSERT INTO "warehouses" ("id", "tenantId", "name", "code", "address", "createdAt", "updatedAt") 
SELECT 'dummy-warehouse', t.id, 'Dummy Warehouse', 'DUMMY', '{}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP 
FROM "tenants" t LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO "inventory" ("id", "tenantId", "warehouseId", "productVariantId", "createdAt", "updatedAt")
SELECT 'dummy-inventory', t.id, 'dummy-warehouse', pv.id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "tenants" t 
CROSS JOIN "product_variants" pv LIMIT 1
ON CONFLICT DO NOTHING;

-- Backfill missing foreign keys
UPDATE "shipments" SET "warehouseId" = COALESCE((SELECT id FROM warehouses LIMIT 1), 'dummy-warehouse') WHERE "warehouseId" IS NULL;
ALTER TABLE "shipments" ALTER COLUMN "warehouseId" SET NOT NULL;

UPDATE "stock_movements" SET "inventoryId" = COALESCE((SELECT id FROM inventory LIMIT 1), 'dummy-inventory') WHERE "inventoryId" IS NULL;
ALTER TABLE "stock_movements" ALTER COLUMN "inventoryId" SET NOT NULL;

-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- CreateIndex


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey


-- AddForeignKey
