-- AlterTable
ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "shipments" ALTER COLUMN "status" SET DEFAULT 'CREATED';
