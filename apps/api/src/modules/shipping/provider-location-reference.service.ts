import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type ReferenceVerificationStatus =
  | 'VERIFIED'
  | 'UNVERIFIED_PROVENANCE'
  | 'INVALID_LOCATION';

@Injectable()
export class ProviderLocationReferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async listActiveCommunes(wilayaId: string) {
    const wilaya = await this.prisma.wilaya.findUnique({
      where: { id: wilayaId },
      select: { id: true },
    });
    if (!wilaya) throw new NotFoundException('WILAYA_NOT_FOUND');

    return this.prisma.commune.findMany({
      where: { wilayaId, isActive: true },
      orderBy: [{ code: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        wilayaId: true,
        code: true,
        nameAr: true,
        nameFr: true,
        nameEn: true,
      },
    });
  }

  async listProviderWilayaMappings(isSuperAdmin: boolean) {
    this.assertPlatformAuthority(isSuperAdmin);
    const mappings = await this.prisma.providerWilayaMapping.findMany({
      orderBy: [{ providerId: 'asc' }, { providerWilayaId: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        providerWilayaId: true,
        source: true,
        sourceVersion: true,
        verifiedAt: true,
        isActive: true,
        provider: { select: { id: true, code: true, name: true } },
        wilaya: { select: { id: true, code: true, nameAr: true, nameFr: true, nameEn: true } },
      },
    });
    return mappings.map((mapping) => ({
      ...mapping,
      verificationStatus: this.provenanceStatus(mapping),
    }));
  }

  async listProviderCommuneMappings(isSuperAdmin: boolean) {
    this.assertPlatformAuthority(isSuperAdmin);
    const mappings = await this.prisma.providerCommuneMapping.findMany({
      orderBy: [
        { providerWilayaMappingId: 'asc' },
        { providerCommuneId: 'asc' },
        { id: 'asc' },
      ],
      select: {
        id: true,
        providerCommuneId: true,
        source: true,
        sourceVersion: true,
        verifiedAt: true,
        isActive: true,
        providerWilayaMapping: {
          select: {
            id: true,
            wilayaId: true,
            providerWilayaId: true,
            source: true,
            sourceVersion: true,
            verifiedAt: true,
            isActive: true,
            provider: { select: { id: true, code: true, name: true } },
          },
        },
        commune: {
          select: { id: true, wilayaId: true, code: true, nameAr: true, nameFr: true, nameEn: true },
        },
      },
    });
    return mappings.map((mapping) => ({
      ...mapping,
      verificationStatus: this.providerCommuneStatus({
        ...mapping,
        communeWilayaId: mapping.commune.wilayaId,
        mappingWilayaId: mapping.providerWilayaMapping.wilayaId,
        parentSource: mapping.providerWilayaMapping.source,
        parentSourceVersion: mapping.providerWilayaMapping.sourceVersion,
        parentVerifiedAt: mapping.providerWilayaMapping.verifiedAt,
        parentIsActive: mapping.providerWilayaMapping.isActive,
      }),
    }));
  }

  async listPickupPoints(isSuperAdmin: boolean, verifiedOnly = false) {
    this.assertPlatformAuthority(isSuperAdmin);
    const pickupPoints = await this.prisma.pickupPoint.findMany({
      orderBy: [{ providerId: 'asc' }, { code: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        wilaya: true,
        commune: true,
        address: true,
        lat: true,
        lng: true,
        wilayaId: true,
        communeId: true,
        source: true,
        sourceVersion: true,
        verifiedAt: true,
        isActive: true,
        provider: { select: { id: true, code: true, name: true } },
        wilayaRef: { select: { id: true, code: true, nameAr: true, nameFr: true, nameEn: true } },
        communeRef: { select: { id: true, wilayaId: true, code: true, nameAr: true, nameFr: true, nameEn: true } },
      },
    });
    const projected = pickupPoints.map((pickupPoint) => ({
      ...pickupPoint,
      verificationStatus: this.pickupPointStatus(pickupPoint),
    }));
    return verifiedOnly
      ? projected.filter((pickupPoint) => pickupPoint.verificationStatus === 'VERIFIED')
      : projected;
  }

  providerCommuneStatus(input: {
    source: string | null;
    sourceVersion: string | null;
    verifiedAt: Date | null;
    isActive: boolean;
    communeWilayaId: string;
    mappingWilayaId: string;
    parentSource?: string | null;
    parentSourceVersion?: string | null;
    parentVerifiedAt?: Date | null;
    parentIsActive?: boolean;
  }): ReferenceVerificationStatus {
    if (input.communeWilayaId !== input.mappingWilayaId) return 'INVALID_LOCATION';
    if (input.parentIsActive !== undefined && this.provenanceStatus({
      source: input.parentSource ?? null,
      sourceVersion: input.parentSourceVersion ?? null,
      verifiedAt: input.parentVerifiedAt ?? null,
      isActive: input.parentIsActive,
    }) !== 'VERIFIED') {
      return 'UNVERIFIED_PROVENANCE';
    }
    return this.provenanceStatus(input);
  }

  pickupPointStatus(input: {
    wilayaId: string | null;
    communeId: string | null;
    communeRef: { wilayaId: string } | null;
    source: string | null;
    sourceVersion: string | null;
    verifiedAt: Date | null;
    isActive: boolean;
  }): ReferenceVerificationStatus {
    if (input.communeId && (!input.communeRef || input.communeRef.wilayaId !== input.wilayaId)) {
      return 'INVALID_LOCATION';
    }
    if (!input.wilayaId) return 'UNVERIFIED_PROVENANCE';
    return this.provenanceStatus(input);
  }

  private provenanceStatus(input: {
    source: string | null;
    sourceVersion: string | null;
    verifiedAt: Date | null;
    isActive: boolean;
  }): ReferenceVerificationStatus {
    return input.isActive
      && Boolean(input.source?.trim())
      && Boolean(input.sourceVersion?.trim())
      && input.verifiedAt instanceof Date
      ? 'VERIFIED'
      : 'UNVERIFIED_PROVENANCE';
  }

  private assertPlatformAuthority(isSuperAdmin: boolean) {
    if (!isSuperAdmin) {
      throw new ForbiddenException('PLATFORM_REFERENCE_DATA_ACCESS_REQUIRED');
    }
  }
}
