-- CreateEnum
CREATE TYPE "AppInstallationStatus" AS ENUM ('PENDING_CONFIGURATION', 'ENABLED', 'SUSPENDED', 'FAILED', 'UNINSTALLED');

-- CreateEnum
CREATE TYPE "AppHealthStatus" AS ENUM ('UNKNOWN', 'HEALTHY', 'DEGRADED', 'UNHEALTHY');

-- CreateTable
CREATE TABLE "app_definitions" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "manifest" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_installations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "storeId" TEXT,
    "appDefinitionId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "status" "AppInstallationStatus" NOT NULL DEFAULT 'PENDING_CONFIGURATION',
    "health" "AppHealthStatus" NOT NULL DEFAULT 'UNKNOWN',
    "configuration" JSONB,
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_installations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_permission_grants" (
    "id" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "app_permission_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_secret_references" (
    "id" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "encryptedValue" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "rotatedAt" TIMESTAMP(3),

    CONSTRAINT "app_secret_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_event_subscriptions" (
    "id" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_event_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_definitions_key_key" ON "app_definitions"("key");

-- CreateIndex
CREATE INDEX "app_definitions_isActive_idx" ON "app_definitions"("isActive");

-- CreateIndex
CREATE INDEX "app_installations_tenantId_storeId_status_idx" ON "app_installations"("tenantId", "storeId", "status");

-- CreateIndex
CREATE INDEX "app_installations_appDefinitionId_status_idx" ON "app_installations"("appDefinitionId", "status");

-- CreateIndex
CREATE INDEX "app_permission_grants_permission_idx" ON "app_permission_grants"("permission");

-- CreateIndex
CREATE UNIQUE INDEX "app_permission_grants_installationId_permission_key" ON "app_permission_grants"("installationId", "permission");

-- CreateIndex
CREATE UNIQUE INDEX "app_secret_references_installationId_key_key" ON "app_secret_references"("installationId", "key");

-- CreateIndex
CREATE INDEX "app_event_subscriptions_eventType_enabled_idx" ON "app_event_subscriptions"("eventType", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "app_event_subscriptions_installationId_eventType_key" ON "app_event_subscriptions"("installationId", "eventType");

-- AddForeignKey
ALTER TABLE "app_installations" ADD CONSTRAINT "app_installations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_installations" ADD CONSTRAINT "app_installations_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_installations" ADD CONSTRAINT "app_installations_appDefinitionId_fkey" FOREIGN KEY ("appDefinitionId") REFERENCES "app_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_permission_grants" ADD CONSTRAINT "app_permission_grants_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "app_installations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_secret_references" ADD CONSTRAINT "app_secret_references_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "app_installations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_event_subscriptions" ADD CONSTRAINT "app_event_subscriptions_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "app_installations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
