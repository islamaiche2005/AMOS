import { PrismaClient } from '@prisma/client';
import {
  ALGERIAN_WILAYAS,
  WilayaInfo,
} from '../../shared/src/constants/wilayas';

export const CANONICAL_WILAYA_DATASET_VERSION = 'amos-shared-58@2026-09-13';

export function assertCanonicalWilayaDataset(
  wilayas: readonly WilayaInfo[] = ALGERIAN_WILAYAS,
): void {
  if (wilayas.length !== 58) {
    throw new Error(`Canonical Wilaya dataset must contain 58 rows; found ${wilayas.length}`);
  }

  const codes = wilayas.map((wilaya) => wilaya.code);
  const uniqueCodes = new Set(codes);
  const expectedCodes = Array.from({ length: 58 }, (_, index) => index + 1);
  if (uniqueCodes.size !== 58 || expectedCodes.some((code) => !uniqueCodes.has(code))) {
    throw new Error('Canonical Wilaya dataset must contain each unique code from 1 through 58');
  }

  for (const wilaya of wilayas) {
    if (!wilaya.nameAr.trim() || !wilaya.nameFr.trim() || !wilaya.nameEn.trim()) {
      throw new Error(`Canonical Wilaya ${wilaya.code} has an empty localized name`);
    }
  }
}

export async function reconcileWilayas(
  prisma: PrismaClient,
  wilayas: readonly WilayaInfo[] = ALGERIAN_WILAYAS,
) {
  assertCanonicalWilayaDataset(wilayas);

  return prisma.$transaction(
    wilayas.map((wilaya) => prisma.wilaya.upsert({
      where: { code: wilaya.code },
      update: {
        nameAr: wilaya.nameAr,
        nameFr: wilaya.nameFr,
        nameEn: wilaya.nameEn,
      },
      create: {
        code: wilaya.code,
        nameAr: wilaya.nameAr,
        nameFr: wilaya.nameFr,
        nameEn: wilaya.nameEn,
      },
    })),
  );
}
