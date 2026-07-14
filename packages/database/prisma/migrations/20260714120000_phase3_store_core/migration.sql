/*
  Warnings:

  - A unique constraint covering the columns `[tenantId,slug]` on the table `stores` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `slug` to the `stores` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "slug" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "stores_tenantId_slug_key" ON "stores"("tenantId", "slug");
