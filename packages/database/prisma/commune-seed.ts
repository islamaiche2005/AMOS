import { PrismaClient } from '@prisma/client';
import {
  ALGERIA_OWNER_COMMUNE_BRANCHES,
  ALGERIA_OWNER_COMMUNE_DATASET_METADATA,
  ALGERIA_OWNER_COMMUNES,
  OwnerApprovedCommuneRow,
} from '../../shared/src/data/algeria-communes';

type CommuneImportClient = Pick<PrismaClient, 'wilaya' | 'commune' | '$transaction'>;

type ExistingCommune = {
  id: string;
  wilayaId: string;
  code: string;
  nameAr: string;
  nameFr: string;
  nameEn: string | null;
  source: string;
  sourceVersion: string;
  verifiedAt: Date;
  isActive: boolean;
};

type PlannedCommune = {
  existingId: string | null;
  data: {
    wilayaId: string;
    code: string;
    nameAr: string;
    nameFr: string;
    nameEn: null;
    source: string;
    sourceVersion: string;
    verifiedAt: Date;
    isActive: true;
  };
};

export type CommuneImportPlan = {
  sourceRows: number;
  acceptedRows: number;
  rejectedRows: number;
  inserts: PlannedCommune[];
  updates: PlannedCommune[];
  noops: PlannedCommune[];
  deletes: 0;
  resolvedWilayas: number;
};

const expectedWilayaNumbers = Array.from(
  { length: 58 },
  (_, index) => String(index + 1).padStart(2, '0'),
);

export function assertCanonicalCommuneDataset(
  rows: readonly OwnerApprovedCommuneRow[] = ALGERIA_OWNER_COMMUNES,
): void {
  if (ALGERIA_OWNER_COMMUNE_DATASET_METADATA.source !== 'owner-approved-delivery-company-script') {
    throw new Error('Unexpected canonical Commune source');
  }
  if (ALGERIA_OWNER_COMMUNE_DATASET_METADATA.sourceVersion !== 'owner-delivery-script@2026-09-13') {
    throw new Error('Unexpected canonical Commune source version');
  }
  if (ALGERIA_OWNER_COMMUNE_BRANCHES.length !== 58 || rows.length !== 1600) {
    throw new Error(`Canonical Commune dataset must contain 58 branches and 1600 rows; found ${ALGERIA_OWNER_COMMUNE_BRANCHES.length} and ${rows.length}`);
  }
  if (ALGERIA_OWNER_COMMUNE_BRANCHES.some((branch, index) =>
    branch.wilayaNumber !== expectedWilayaNumbers[index]
    || branch.wilayaCode !== index + 1)) {
    throw new Error('Canonical Commune branches must preserve source numbering 01 through 58');
  }

  const keys = new Set<string>();
  for (const row of rows) {
    const expectedCode = `DZ-${row.wilayaNumber}-${String(row.sourceOrder).padStart(3, '0')}`;
    if (
      row.wilayaNumber !== String(row.wilayaCode).padStart(2, '0')
      || row.communeCode !== expectedCode
      || row.sourceOrder < 1
      || !row.nameAr.trim()
    ) {
      throw new Error(`Invalid canonical Commune row ${row.communeCode}`);
    }
    const key = `${row.wilayaNumber}:${row.communeCode}`;
    if (keys.has(key)) throw new Error(`Duplicate canonical Commune key ${key}`);
    keys.add(key);
  }
}

function isUnchanged(existing: ExistingCommune, planned: PlannedCommune['data']): boolean {
  return existing.wilayaId === planned.wilayaId
    && existing.code === planned.code
    && existing.nameAr === planned.nameAr
    && existing.nameFr === planned.nameFr
    && existing.nameEn === planned.nameEn
    && existing.source === planned.source
    && existing.sourceVersion === planned.sourceVersion
    && existing.verifiedAt.getTime() === planned.verifiedAt.getTime()
    && existing.isActive === planned.isActive;
}

export async function planCommuneImport(
  prisma: CommuneImportClient,
  rows: readonly OwnerApprovedCommuneRow[] = ALGERIA_OWNER_COMMUNES,
): Promise<CommuneImportPlan> {
  assertCanonicalCommuneDataset(rows);

  const wilayas = await prisma.wilaya.findMany({
    where: { code: { in: Array.from({ length: 58 }, (_, index) => index + 1) } },
    select: { id: true, code: true },
    orderBy: { code: 'asc' },
  });
  const wilayaIds = new Map(wilayas.map((wilaya) => [wilaya.code, wilaya.id]));
  if (wilayaIds.size !== 58 || Array.from({ length: 58 }, (_, index) => index + 1)
    .some((code) => !wilayaIds.has(code))) {
    throw new Error(`All 58 persisted Wilayas must exist before Commune import; resolved ${wilayaIds.size}`);
  }

  const existingRows = await prisma.commune.findMany({
    where: { wilayaId: { in: [...wilayaIds.values()] } },
    select: {
      id: true,
      wilayaId: true,
      code: true,
      nameAr: true,
      nameFr: true,
      nameEn: true,
      source: true,
      sourceVersion: true,
      verifiedAt: true,
      isActive: true,
    },
  });
  const existingByKey = new Map(
    existingRows.map((row) => [`${row.wilayaId}:${row.code}`, row]),
  );
  const verifiedAt = new Date(ALGERIA_OWNER_COMMUNE_DATASET_METADATA.verifiedAt);
  const plan: CommuneImportPlan = {
    sourceRows: rows.length,
    acceptedRows: rows.length,
    rejectedRows: 0,
    inserts: [],
    updates: [],
    noops: [],
    deletes: 0,
    resolvedWilayas: wilayaIds.size,
  };

  for (const row of rows) {
    const wilayaId = wilayaIds.get(row.wilayaCode);
    if (!wilayaId) throw new Error(`Source Wilaya ${row.wilayaNumber} did not resolve`);
    const data: PlannedCommune['data'] = {
      wilayaId,
      code: row.communeCode,
      nameAr: row.nameAr,
      nameFr: row.nameAr,
      nameEn: null,
      source: ALGERIA_OWNER_COMMUNE_DATASET_METADATA.source,
      sourceVersion: ALGERIA_OWNER_COMMUNE_DATASET_METADATA.sourceVersion,
      verifiedAt,
      isActive: true,
    };
    const existing = existingByKey.get(`${wilayaId}:${row.communeCode}`) as ExistingCommune | undefined;
    const planned = { existingId: existing?.id ?? null, data };
    if (!existing) plan.inserts.push(planned);
    else if (isUnchanged(existing, data)) plan.noops.push(planned);
    else plan.updates.push(planned);
  }

  return plan;
}

export async function applyCommuneImport(
  prisma: CommuneImportClient,
  plan: CommuneImportPlan,
): Promise<void> {
  if (plan.rejectedRows !== 0 || plan.acceptedRows !== 1600 || plan.deletes !== 0) {
    throw new Error('Refusing to apply an incomplete or destructive Commune import plan');
  }
  const operations = [
    ...[...plan.inserts, ...plan.updates].map(({ data }) => prisma.commune.upsert({
      where: {
        wilayaId_code: {
          wilayaId: data.wilayaId,
          code: data.code,
        },
      },
      create: data,
      update: data,
    })),
  ];
  if (operations.length > 0) await prisma.$transaction(operations);
}

export async function reconcileCommunes(prisma: CommuneImportClient): Promise<CommuneImportPlan> {
  const plan = await planCommuneImport(prisma);
  await applyCommuneImport(prisma, plan);
  return plan;
}

export function summarizeCommuneImportPlan(plan: CommuneImportPlan) {
  return {
    sourceRows: plan.sourceRows,
    acceptedRows: plan.acceptedRows,
    rejectedRows: plan.rejectedRows,
    inserts: plan.inserts.length,
    updates: plan.updates.length,
    noops: plan.noops.length,
    deletes: plan.deletes,
    resolvedWilayas: plan.resolvedWilayas,
    providerMappingsTouched: 0,
    pickupPointsTouched: 0,
    externalCalls: 0,
  };
}
