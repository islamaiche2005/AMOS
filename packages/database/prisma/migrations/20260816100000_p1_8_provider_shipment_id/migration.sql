-- AlterTable
ALTER TABLE "shipments" ADD COLUMN "providerShipmentId" TEXT;

-- CreateIndex
CREATE INDEX "shipments_account_provider_reference_idx" ON "shipments"("courierAccountId", "providerShipmentId");
