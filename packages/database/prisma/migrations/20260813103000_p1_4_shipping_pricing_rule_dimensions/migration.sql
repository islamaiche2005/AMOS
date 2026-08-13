-- CreateEnum
CREATE TYPE "ShippingPricingDeliveryMode" AS ENUM ('HOME', 'STOP_DESK');

-- AlterTable
ALTER TABLE "shipping_pricing_rules"
ADD COLUMN "storeId" TEXT,
ADD COLUMN "productId" TEXT,
ADD COLUMN "productVariantId" TEXT,
ADD COLUMN "wilayaId" TEXT,
ADD COLUMN "deliveryMode" "ShippingPricingDeliveryMode",
ADD COLUMN "storeShippingProviderId" TEXT,
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'DZD',
ADD COLUMN "isFreeShipping" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "spr_scope_enabled_idx"
ON "shipping_pricing_rules"("tenantId", "storeId", "enabled");

-- CreateIndex
CREATE INDEX "spr_scope_product_variant_idx"
ON "shipping_pricing_rules"("tenantId", "storeId", "productId", "productVariantId");

-- CreateIndex
CREATE INDEX "spr_scope_wilaya_mode_idx"
ON "shipping_pricing_rules"("tenantId", "storeId", "wilayaId", "deliveryMode");

-- CreateIndex
CREATE INDEX "spr_scope_provider_idx"
ON "shipping_pricing_rules"("tenantId", "storeId", "storeShippingProviderId");

-- AddForeignKey
ALTER TABLE "shipping_pricing_rules"
ADD CONSTRAINT "shipping_pricing_rules_storeId_fkey"
FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_pricing_rules"
ADD CONSTRAINT "shipping_pricing_rules_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_pricing_rules"
ADD CONSTRAINT "shipping_pricing_rules_productVariantId_fkey"
FOREIGN KEY ("productVariantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_pricing_rules"
ADD CONSTRAINT "shipping_pricing_rules_wilayaId_fkey"
FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipping_pricing_rules"
ADD CONSTRAINT "shipping_pricing_rules_storeShippingProviderId_fkey"
FOREIGN KEY ("storeShippingProviderId") REFERENCES "store_shipping_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
