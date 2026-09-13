import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('P1-20B location and STOP_DESK schema contract', () => {
  const schema = readFileSync(
    resolve(__dirname, '../../../../../packages/database/prisma/schema.prisma'),
    'utf8',
  );
  const migration = readFileSync(
    resolve(
      __dirname,
      '../../../../../packages/database/prisma/migrations/20260913083641_p1_20b_location_stop_desk_foundation/migration.sql',
    ),
    'utf8',
  );

  const model = (name: string) => {
    const match = schema.match(new RegExp(`model ${name} \\{([\\s\\S]*?)\\n\\}`, 'm'));
    if (!match) throw new Error(`Missing Prisma model ${name}`);
    return match[1];
  };

  it('scopes Commune codes to Wilaya, permitting the same code in another Wilaya', () => {
    expect(model('Commune')).toContain('@@unique([wilayaId, code])');
    expect(model('Commune')).not.toContain('code          String   @unique');
    expect(model('Commune')).toContain('onDelete: Restrict');
  });

  it('scopes internal and external Wilaya uniqueness to each provider', () => {
    const block = model('ProviderWilayaMapping');
    expect(block).toContain('@@unique([providerId, wilayaId])');
    expect(block).toContain('@@unique([providerId, providerWilayaId])');
    expect(block).not.toContain('providerWilayaId String           @unique');
  });

  it('scopes internal and external Commune uniqueness to each ProviderWilayaMapping', () => {
    const block = model('ProviderCommuneMapping');
    expect(block).toContain('@@unique([providerWilayaMappingId, communeId])');
    expect(block).toContain('@@unique([providerWilayaMappingId, providerCommuneId])');
  });

  it('keeps PickupPoint code provider-scoped and new metadata nullable', () => {
    const block = model('PickupPoint');
    expect(block).toContain('@@unique([providerId, code])');
    for (const field of ['wilayaId', 'communeId', 'source', 'sourceVersion', 'verifiedAt']) {
      expect(block).toMatch(new RegExp(`\\n\\s+${field}\\s+\\w+\\?`));
    }
  });

  it('contains no data import or destructive migration statements', () => {
    expect(migration).toContain('CREATE TABLE "communes"');
    expect(migration).toContain('ALTER TABLE "pickup_points" ADD COLUMN');
    expect(migration).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM|INSERT\s+INTO|UPDATE\s+"/i);
  });
});
