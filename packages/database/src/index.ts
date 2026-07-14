/**
 * AMOS Database Package
 *
 * Exports Prisma Client instance and related utilities.
 * All database access should go through this package.
 */

// Re-export Prisma client
export { PrismaClient } from '@prisma/client';
export * from '@prisma/client';

export const DATABASE_PACKAGE_VERSION = '0.1.0';
