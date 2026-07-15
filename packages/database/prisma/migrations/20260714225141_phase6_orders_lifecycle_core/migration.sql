/*
  Warnings:

  - Added the required column `customerPhoneRaw` to the `orders` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "productVariantId" TEXT,
ADD COLUMN     "skuSnapshot" TEXT,
ADD COLUMN     "variantSnapshot" JSONB;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "customerPhoneRaw" TEXT NOT NULL,
ADD COLUMN     "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "externalReference" TEXT,
ADD COLUMN     "warehouseId" TEXT;

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "nextOrderSeq" INTEGER NOT NULL DEFAULT 1000;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_productVariantId_fkey" FOREIGN KEY ("productVariantId") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX "orders_tenantId_storeId_source_externalReference_key" ON "orders"("tenantId", "storeId", "source", "externalReference") WHERE "externalReference" IS NOT NULL;
