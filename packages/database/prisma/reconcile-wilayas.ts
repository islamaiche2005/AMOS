import { PrismaClient } from '@prisma/client';
import {
  CANONICAL_WILAYA_DATASET_VERSION,
  reconcileWilayas,
} from './wilaya-seed';

const prisma = new PrismaClient();

reconcileWilayas(prisma)
  .then((wilayas) => {
    console.log(
      `Reconciled ${wilayas.length} Wilayas from ${CANONICAL_WILAYA_DATASET_VERSION}.`,
    );
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
