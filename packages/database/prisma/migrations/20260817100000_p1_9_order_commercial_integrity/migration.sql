-- AlterTable
ALTER TABLE "orders"
ADD COLUMN     "orderSequence" INTEGER,
ADD COLUMN     "checkoutIdempotencyKeyHash" TEXT,
ADD COLUMN     "checkoutRequestHash" TEXT,
ADD COLUMN     "discountSnapshot" JSONB,
ADD COLUMN     "shippingSnapshot" JSONB;

-- AlterTable
ALTER TABLE "order_items"
ADD COLUMN     "selectedAttributes" JSONB;

-- CreateIndex
CREATE UNIQUE INDEX "orders_store_order_sequence_key" ON "orders"("storeId", "orderSequence");

-- CreateIndex
CREATE UNIQUE INDEX "orders_tenant_store_checkout_idempotency_key" ON "orders"("tenantId", "storeId", "checkoutIdempotencyKeyHash");
