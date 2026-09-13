import { PrismaClient } from '@prisma/client';
import { ALGERIAN_WILAYAS, WilayaInfo } from '@amos/shared';
import {
  assertCanonicalWilayaDataset,
  CANONICAL_WILAYA_DATASET_VERSION,
  reconcileWilayas,
} from '../../../../../packages/database/prisma/wilaya-seed';

describe('P1-20C canonical Wilaya data readiness', () => {
  it('contains exactly 58 Wilayas with complete unique codes 1 through 58', () => {
    const codes = ALGERIAN_WILAYAS.map((wilaya) => wilaya.code);
    expect(ALGERIAN_WILAYAS).toHaveLength(58);
    expect(new Set(codes).size).toBe(58);
    expect([...codes].sort((left, right) => left - right))
      .toEqual(Array.from({ length: 58 }, (_, index) => index + 1));
  });

  it('has non-empty Arabic, French, and English names for every code', () => {
    for (const wilaya of ALGERIAN_WILAYAS) {
      expect(wilaya.nameAr.trim()).not.toBe('');
      expect(wilaya.nameFr.trim()).not.toBe('');
      expect(wilaya.nameEn.trim()).not.toBe('');
    }
  });

  it('records an explicit internal dataset version', () => {
    expect(CANONICAL_WILAYA_DATASET_VERSION).toBe('amos-shared-58@2026-09-13');
  });

  it.each([
    ['partial', ALGERIAN_WILAYAS.slice(0, 57)],
    ['duplicate', [...ALGERIAN_WILAYAS.slice(0, 57), ALGERIAN_WILAYAS[0]]],
    ['empty name', ALGERIAN_WILAYAS.map((wilaya) =>
      wilaya.code === 58 ? { ...wilaya, nameAr: '' } : wilaya)],
  ] satisfies Array<[string, readonly WilayaInfo[]]>)('fails closed for a %s dataset', (_case, data) => {
    expect(() => assertCanonicalWilayaDataset(data)).toThrow();
  });

  it('is idempotent, preserves existing UUIDs, and creates no duplicate codes', async () => {
    const originalIds = new Map([
      [1, 'eb182ec3-cd81-456c-b983-b2d7acd1679e'],
      [2, '7669ae88-bb53-4f75-b32b-5ffbde5aa862'],
      [3, '50ea4177-ea55-47a3-9355-fbdec7f2dad8'],
      [4, '4fbf390a-58e3-471e-b85c-2347648adf54'],
      [5, '6c8372f7-f124-4799-a855-fa6cc9695267'],
      [6, '552f0355-c1a9-41fa-ab1a-e092bdd29457'],
      [16, '0c3076d3-8e6b-49c0-a5e4-b64429754e90'],
      [31, '61bfafc1-6e40-4fb4-8dcd-248f3bb3933d'],
    ]);
    const rows = new Map<number, any>(
      [...originalIds].map(([code, id]) => [code, {
        id,
        code,
        nameAr: `ar-${code}`,
        nameFr: `fr-${code}`,
        nameEn: code === 6 ? 'Béjaïa' : `en-${code}`,
      }]),
    );
    const prisma = {
      wilaya: {
        upsert: jest.fn(async ({ where, update, create }: any) => {
          const current = rows.get(where.code);
          const next = current
            ? { ...current, ...update }
            : { id: `new-${where.code}`, ...create };
          rows.set(where.code, next);
          return next;
        }),
      },
      $transaction: jest.fn(async (operations: Array<Promise<unknown>>) => Promise.all(operations)),
    } as unknown as PrismaClient;

    await reconcileWilayas(prisma);
    const idsAfterFirstRun = new Map([...rows].map(([code, row]) => [code, row.id]));
    await reconcileWilayas(prisma);

    expect(rows.size).toBe(58);
    expect([...rows.keys()].sort((left, right) => left - right))
      .toEqual(Array.from({ length: 58 }, (_, index) => index + 1));
    for (const [code, id] of originalIds) expect(rows.get(code)?.id).toBe(id);
    expect(new Map([...rows].map(([code, row]) => [code, row.id]))).toEqual(idsAfterFirstRun);
    expect(rows.get(6)?.nameEn).toBe('Bejaia');
    expect((prisma as any).wilaya.upsert).toHaveBeenCalledTimes(116);
  });
});
