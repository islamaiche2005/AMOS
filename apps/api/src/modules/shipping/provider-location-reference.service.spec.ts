import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProviderLocationReferenceService } from './provider-location-reference.service';

describe('ProviderLocationReferenceService', () => {
  let prisma: any;
  let service: ProviderLocationReferenceService;

  beforeEach(() => {
    prisma = {
      wilaya: { findUnique: jest.fn().mockResolvedValue({ id: 'wilaya-1' }) },
      commune: { findMany: jest.fn().mockResolvedValue([]) },
      providerWilayaMapping: { findMany: jest.fn().mockResolvedValue([]) },
      providerCommuneMapping: { findMany: jest.fn().mockResolvedValue([]) },
      pickupPoint: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new ProviderLocationReferenceService(prisma);
  });

  it('lists active Communes only within the exact persisted Wilaya', async () => {
    await service.listActiveCommunes('wilaya-1');
    expect(prisma.wilaya.findUnique).toHaveBeenCalledWith({
      where: { id: 'wilaya-1' },
      select: { id: true },
    });
    expect(prisma.commune.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { wilayaId: 'wilaya-1', isActive: true },
    }));
  });

  it('fails closed when the requested persisted Wilaya does not exist', async () => {
    prisma.wilaya.findUnique.mockResolvedValue(null);
    await expect(service.listActiveCommunes('missing')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.commune.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['listProviderWilayaMappings'],
    ['listProviderCommuneMappings'],
    ['listPickupPoints'],
  ] as const)('requires SuperAdmin authority for privileged %s reads', async (method) => {
    await expect((service[method] as any)(false)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a Provider Commune mapping whose Commune belongs to another Wilaya', () => {
    expect(service.providerCommuneStatus({
      source: 'provider-contract',
      sourceVersion: '2026-09-13',
      verifiedAt: new Date(),
      isActive: true,
      communeWilayaId: 'wilaya-2',
      mappingWilayaId: 'wilaya-1',
    })).toBe('INVALID_LOCATION');
  });

  it('does not verify a Provider Commune mapping whose parent Wilaya mapping is unverified', () => {
    expect(service.providerCommuneStatus({
      source: 'provider-contract',
      sourceVersion: '2026-09-13',
      verifiedAt: new Date(),
      isActive: true,
      communeWilayaId: 'wilaya-1',
      mappingWilayaId: 'wilaya-1',
      parentSource: '',
      parentSourceVersion: 'v1',
      parentVerifiedAt: new Date(),
      parentIsActive: true,
    })).toBe('UNVERIFIED_PROVENANCE');
  });

  it('keeps legacy nullable PickupPoint metadata readable but unverified', async () => {
    prisma.pickupPoint.findMany.mockResolvedValue([{
      id: 'desk-legacy',
      code: '001',
      name: 'Legacy desk',
      wilaya: 'Alger',
      commune: 'Alger Centre',
      address: null,
      lat: null,
      lng: null,
      wilayaId: null,
      communeId: null,
      source: null,
      sourceVersion: null,
      verifiedAt: null,
      isActive: true,
      provider: { id: 'provider-1', code: 'MOCK', name: 'Mock' },
      wilayaRef: null,
      communeRef: null,
    }]);

    await expect(service.listPickupPoints(true)).resolves.toEqual([
      expect.objectContaining({ id: 'desk-legacy', verificationStatus: 'UNVERIFIED_PROVENANCE' }),
    ]);
  });

  it('fails closed when a PickupPoint Commune belongs to another assigned Wilaya', () => {
    expect(service.pickupPointStatus({
      wilayaId: 'wilaya-1',
      communeId: 'commune-2',
      communeRef: { wilayaId: 'wilaya-2' },
      source: 'provider-contract',
      sourceVersion: '2026-09-13',
      verifiedAt: new Date(),
      isActive: true,
    })).toBe('INVALID_LOCATION');
  });

  it('returns and filters only fully verified operational PickupPoints', async () => {
    const base = {
      code: '001', name: 'Desk', wilaya: 'Alger', commune: 'Alger Centre',
      address: null, lat: null, lng: null, communeId: null, communeRef: null,
      isActive: true, provider: { id: 'provider-1', code: 'MOCK', name: 'Mock' },
      wilayaRef: { id: 'wilaya-1', code: 16, nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers' },
    };
    prisma.pickupPoint.findMany.mockResolvedValue([
      {
        ...base, id: 'verified', wilayaId: 'wilaya-1', source: 'contract',
        sourceVersion: 'v1', verifiedAt: new Date(),
      },
      {
        ...base, id: 'unverified', wilayaId: 'wilaya-1', source: '',
        sourceVersion: 'v1', verifiedAt: new Date(),
      },
    ]);

    await expect(service.listPickupPoints(true, true)).resolves.toEqual([
      expect.objectContaining({ id: 'verified', verificationStatus: 'VERIFIED' }),
    ]);
  });
});
