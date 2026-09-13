import { PrismaClient } from '@prisma/client';
import {
  applyCommuneImport,
  planCommuneImport,
  summarizeCommuneImportPlan,
} from './commune-seed';

const prisma = new PrismaClient();
const dryRun = process.argv.includes('--dry-run');

planCommuneImport(prisma)
  .then(async (plan) => {
    console.log(JSON.stringify({ mode: dryRun ? 'dry-run' : 'apply', ...summarizeCommuneImportPlan(plan) }));
    if (!dryRun) {
      await applyCommuneImport(prisma, plan);
      console.log(JSON.stringify({ appliedInserts: plan.inserts.length, appliedUpdates: plan.updates.length }));
    }
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
