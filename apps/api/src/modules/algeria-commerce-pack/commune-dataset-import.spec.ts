import { createHash } from 'crypto';
import { PrismaClient } from '@prisma/client';
import {
  ALGERIA_OWNER_COMMUNE_BRANCHES,
  ALGERIA_OWNER_COMMUNE_DATASET_METADATA,
  ALGERIA_OWNER_COMMUNES,
} from '../../../../../packages/shared/src/data/algeria-communes';
import {
  applyCommuneImport,
  assertCanonicalCommuneDataset,
  planCommuneImport,
  summarizeCommuneImportPlan,
} from '../../../../../packages/database/prisma/commune-seed';

describe('P1-20D owner-approved Commune dataset import', () => {
  it('preserves all 58 source branches in exact 01 through 58 order', () => {
    expect(ALGERIA_OWNER_COMMUNE_BRANCHES.map((branch) => branch.wilayaNumber))
      .toEqual(Array.from({ length: 58 }, (_, index) => String(index + 1).padStart(2, '0')));
    expect(ALGERIA_OWNER_COMMUNE_BRANCHES.slice(48).map((branch) => branch.label)).toEqual([
      '49 ~ تيميمون',
      '50 ~ برج باجي مختار',
      '51 ~ أولاد جلال',
      '52 ~ بني عباس',
      '53 ~ عين صالح',
      '54 ~ عين قزام',
      '55 ~ توقرت',
      '56 ~ جانت',
      '57 ~ المغير',
      '58 ~ المنيعة',
    ]);
  });

  it('preserves exact Commune order, names, whitespace, and Wilaya membership', () => {
    expect(ALGERIA_OWNER_COMMUNES).toHaveLength(1600);
    expect(ALGERIA_OWNER_COMMUNES.slice(0, 4)).toEqual([
      { wilayaNumber: '01', wilayaCode: 1, communeCode: 'DZ-01-001', sourceOrder: 1, nameAr: 'أدرار' },
      { wilayaNumber: '01', wilayaCode: 1, communeCode: 'DZ-01-002', sourceOrder: 2, nameAr: 'تامست' },
      { wilayaNumber: '01', wilayaCode: 1, communeCode: 'DZ-01-003', sourceOrder: 3, nameAr: 'شروين' },
      { wilayaNumber: '01', wilayaCode: 1, communeCode: 'DZ-01-004', sourceOrder: 4, nameAr: 'رقان  ' },
    ]);
    expect(ALGERIA_OWNER_COMMUNES.find((row) => row.communeCode === 'DZ-58-003')?.nameAr)
      .toBe('المنصورة ');
  });

  it('generates deterministic unique internal codes without merging cross-Wilaya names', () => {
    assertCanonicalCommuneDataset();
    const keys = ALGERIA_OWNER_COMMUNES.map((row) => `${row.wilayaNumber}:${row.communeCode}`);
    expect(new Set(keys).size).toBe(1600);
    expect(ALGERIA_OWNER_COMMUNES.filter((row) => row.nameAr === 'جانت').map((row) => row.wilayaNumber))
      .toEqual(['33', '56']);
  });

  it('matches the fixed canonical rows checksum and source metadata', () => {
    const checksum = createHash('sha256')
      .update(JSON.stringify(ALGERIA_OWNER_COMMUNES))
      .digest('hex')
      .toUpperCase();
    expect(checksum).toBe(ALGERIA_OWNER_COMMUNE_DATASET_METADATA.canonicalRowsSha256);
    expect(ALGERIA_OWNER_COMMUNE_DATASET_METADATA).toMatchObject({
      source: 'owner-approved-delivery-company-script',
      sourceVersion: 'owner-delivery-script@2026-09-13',
      verifiedAt: '2026-09-13T00:00:00.000Z',
    });
  });

  it('creates once, then performs an exact no-op with stable Commune and Wilaya UUIDs', async () => {
    const wilayas = Array.from({ length: 58 }, (_, index) => ({
      id: `wilaya-uuid-${String(index + 1).padStart(2, '0')}`,
      code: index + 1,
    }));
    const communes = new Map<string, any>();
    const providerWilayaMapping = { create: jest.fn(), update: jest.fn() };
    const providerCommuneMapping = { create: jest.fn(), update: jest.fn() };
    const pickupPoint = { create: jest.fn(), update: jest.fn() };
    const externalProvider = jest.fn();
    let idSequence = 0;
    const prisma = {
      wilaya: {
        findMany: jest.fn(async () => wilayas),
      },
      commune: {
        findMany: jest.fn(async () => [...communes.values()]),
        upsert: jest.fn(async ({ where, create, update }: any) => {
          const key = `${where.wilayaId_code.wilayaId}:${where.wilayaId_code.code}`;
          const current = communes.get(key);
          const row = current
            ? { ...current, ...update }
            : { id: `commune-uuid-${++idSequence}`, ...create };
          communes.set(key, row);
          return row;
        }),
      },
      providerWilayaMapping,
      providerCommuneMapping,
      pickupPoint,
      externalProvider,
      $transaction: jest.fn(async (operations: Array<Promise<unknown>>) => Promise.all(operations)),
    } as unknown as PrismaClient;

    const wilayaIdsBefore = wilayas.map((wilaya) => wilaya.id);
    const firstPlan = await planCommuneImport(prisma);
    expect(summarizeCommuneImportPlan(firstPlan)).toEqual({
      sourceRows: 1600,
      acceptedRows: 1600,
      rejectedRows: 0,
      inserts: 1600,
      updates: 0,
      noops: 0,
      deletes: 0,
      resolvedWilayas: 58,
      providerMappingsTouched: 0,
      pickupPointsTouched: 0,
      externalCalls: 0,
    });
    await applyCommuneImport(prisma, firstPlan);
    const identitiesAfterFirstRun = [...communes.values()].map((row) => ({
      id: row.id,
      wilayaId: row.wilayaId,
      code: row.code,
      nameAr: row.nameAr,
      source: row.source,
      sourceVersion: row.sourceVersion,
      verifiedAt: row.verifiedAt.toISOString(),
    }));

    const secondPlan = await planCommuneImport(prisma);
    expect(summarizeCommuneImportPlan(secondPlan)).toMatchObject({
      inserts: 0,
      updates: 0,
      noops: 1600,
      deletes: 0,
    });
    await applyCommuneImport(prisma, secondPlan);

    expect([...communes.values()].map((row) => ({
      id: row.id,
      wilayaId: row.wilayaId,
      code: row.code,
      nameAr: row.nameAr,
      source: row.source,
      sourceVersion: row.sourceVersion,
      verifiedAt: row.verifiedAt.toISOString(),
    }))).toEqual(identitiesAfterFirstRun);
    expect(wilayas.map((wilaya) => wilaya.id)).toEqual(wilayaIdsBefore);
    expect((prisma as any).commune.upsert).toHaveBeenCalledTimes(1600);
    expect(providerWilayaMapping.create).not.toHaveBeenCalled();
    expect(providerCommuneMapping.create).not.toHaveBeenCalled();
    expect(pickupPoint.create).not.toHaveBeenCalled();
    expect(externalProvider).not.toHaveBeenCalled();
  });
});
