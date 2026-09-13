-- AlterTable
ALTER TABLE "pickup_points" ADD COLUMN     "communeId" TEXT,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "sourceVersion" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "wilayaId" TEXT;

-- CreateTable
CREATE TABLE "communes" (
    "id" TEXT NOT NULL,
    "wilayaId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameEn" TEXT,
    "source" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_wilaya_mappings" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "wilayaId" TEXT NOT NULL,
    "providerWilayaId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_wilaya_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_commune_mappings" (
    "id" TEXT NOT NULL,
    "providerWilayaMappingId" TEXT NOT NULL,
    "communeId" TEXT NOT NULL,
    "providerCommuneId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_commune_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "communes_wilayaId_isActive_idx" ON "communes"("wilayaId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "communes_wilayaId_code_key" ON "communes"("wilayaId", "code");

-- CreateIndex
CREATE INDEX "provider_wilaya_mappings_providerId_isActive_idx" ON "provider_wilaya_mappings"("providerId", "isActive");

-- CreateIndex
CREATE INDEX "provider_wilaya_mappings_wilayaId_isActive_idx" ON "provider_wilaya_mappings"("wilayaId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "provider_wilaya_mappings_providerId_wilayaId_key" ON "provider_wilaya_mappings"("providerId", "wilayaId");

-- CreateIndex
CREATE UNIQUE INDEX "provider_wilaya_mappings_providerId_providerWilayaId_key" ON "provider_wilaya_mappings"("providerId", "providerWilayaId");

-- CreateIndex
CREATE INDEX "provider_commune_mappings_providerWilayaMappingId_isActive_idx" ON "provider_commune_mappings"("providerWilayaMappingId", "isActive");

-- CreateIndex
CREATE INDEX "provider_commune_mappings_communeId_isActive_idx" ON "provider_commune_mappings"("communeId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "provider_commune_mappings_providerWilayaMappingId_communeId_key" ON "provider_commune_mappings"("providerWilayaMappingId", "communeId");

-- CreateIndex
CREATE UNIQUE INDEX "provider_commune_mappings_providerWilayaMappingId_providerC_key" ON "provider_commune_mappings"("providerWilayaMappingId", "providerCommuneId");

-- CreateIndex
CREATE INDEX "pickup_points_providerId_wilayaId_isActive_idx" ON "pickup_points"("providerId", "wilayaId", "isActive");

-- CreateIndex
CREATE INDEX "pickup_points_providerId_communeId_isActive_idx" ON "pickup_points"("providerId", "communeId", "isActive");

-- AddForeignKey
ALTER TABLE "pickup_points" ADD CONSTRAINT "pickup_points_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_points" ADD CONSTRAINT "pickup_points_communeId_fkey" FOREIGN KEY ("communeId") REFERENCES "communes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communes" ADD CONSTRAINT "communes_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_wilaya_mappings" ADD CONSTRAINT "provider_wilaya_mappings_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "shipment_providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_wilaya_mappings" ADD CONSTRAINT "provider_wilaya_mappings_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_commune_mappings" ADD CONSTRAINT "provider_commune_mappings_providerWilayaMappingId_fkey" FOREIGN KEY ("providerWilayaMappingId") REFERENCES "provider_wilaya_mappings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_commune_mappings" ADD CONSTRAINT "provider_commune_mappings_communeId_fkey" FOREIGN KEY ("communeId") REFERENCES "communes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
