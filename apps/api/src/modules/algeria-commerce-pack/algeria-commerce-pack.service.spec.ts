import { BadRequestException } from '@nestjs/common';
import { CurrencyCode, DeliveryType } from '@prisma/client';
import { containsSensitiveKey } from '../../common/security/sensitive-data-sanitizer';
import {
  ALGERIA_COMMERCE_PACK_APP_DEFINITION,
  ALGERIA_WILAYAS,
} from './algeria-commerce-pack.constants';
import { AlgeriaCommercePackService } from './algeria-commerce-pack.service';
import { AlgeriaDeliveryMode } from './algeria-commerce-pack.types';

describe('AlgeriaCommercePackService', () => {
  const service = new AlgeriaCommercePackService();

  it('contains exactly 58 uniquely coded and identified Wilayas', () => {
    expect(ALGERIA_WILAYAS).toHaveLength(58);
    expect(new Set(ALGERIA_WILAYAS.map((wilaya) => wilaya.code)).size).toBe(58);
    expect(new Set(ALGERIA_WILAYAS.map((wilaya) => wilaya.codeString)).size).toBe(58);
    expect(new Set(ALGERIA_WILAYAS.map((wilaya) => wilaya.id)).size).toBe(58);
    expect(ALGERIA_WILAYAS.map((wilaya) => wilaya.code)).toEqual(
      Array.from({ length: 58 }, (_, index) => index + 1),
    );
  });

  it.each([
    [1, 'dz-wilaya-01', 'Adrar'],
    ['16', 'dz-wilaya-16', 'Alger'],
    ['dz-wilaya-31', 'dz-wilaya-31', 'Oran'],
  ])('resolves representative Wilaya %s', (identifier, id, nameFr) => {
    expect(service.resolveWilaya(identifier)).toMatchObject({ id, nameFr });
  });

  it('rejects an unknown Wilaya', () => {
    expect(() => service.resolveWilaya('99')).toThrow(BadRequestException);
  });

  it('fails closed for communes until an authoritative dataset is supplied', () => {
    expect(service.hasCommuneDataset()).toBe(false);
    expect(service.listCommunes('16')).toEqual([]);
    expect(service.validateWilayaCommune('16', 'alger-centre')).toBe(false);
    expect(() => service.assertWilayaCommune('16', 'Alger Centre')).toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['0555555555', '+213555555555'],
    ['0666666666', '+213666666666'],
    ['0777777777', '+213777777777'],
    ['+213555555555', '+213555555555'],
    ['+213666666666', '+213666666666'],
    ['+213777777777', '+213777777777'],
    ['00213555555555', '+213555555555'],
    ['00213666666666', '+213666666666'],
    ['00213777777777', '+213777777777'],
    ['05 55 55 55 55', '+213555555555'],
  ])('normalizes valid Algerian mobile %s', (input, e164) => {
    expect(service.normalizePhone(input)).toEqual({
      e164,
      national: `0${e164.slice(4)}`,
    });
    expect(service.isValidPhone(input)).toBe(true);
  });

  it.each([
    '',
    '0455555555',
    '0855555555',
    '055555555',
    '05555555555',
    '+212655555555',
    '+213855555555',
    '05A5555555',
  ])('rejects invalid Algerian mobile %s', (input) => {
    expect(service.isValidPhone(input)).toBe(false);
    expect(() => service.normalizePhone(input)).toThrow(BadRequestException);
  });

  it('provides DZD as the Pack default without changing generic currency behavior', () => {
    expect(service.getCurrencyDefault()).toBe(CurrencyCode.DZD);
    expect(Object.values(CurrencyCode)).toEqual(expect.arrayContaining([
      CurrencyCode.DZD,
      CurrencyCode.USD,
      CurrencyCode.EUR,
    ]));
  });

  it('validates HOME and STOP_DESK and maps only at the legacy boundary', () => {
    expect(service.resolveDeliveryMode('HOME')).toBe(AlgeriaDeliveryMode.HOME);
    expect(service.resolveDeliveryMode('stop desk')).toBe(AlgeriaDeliveryMode.STOP_DESK);
    expect(service.toLegacyDeliveryType(AlgeriaDeliveryMode.HOME)).toBe(DeliveryType.HOME);
    expect(service.toLegacyDeliveryType(AlgeriaDeliveryMode.STOP_DESK)).toBe(DeliveryType.OFFICE);
    expect(() => service.resolveDeliveryMode('COURIER_OFFICE')).toThrow(BadRequestException);
  });

  it('exposes a safe store-scoped first-party App Runtime descriptor', () => {
    expect(ALGERIA_COMMERCE_PACK_APP_DEFINITION).toMatchObject({
      key: 'amos.algeria-commerce-pack',
      manifest: {
        kind: 'FIRST_PARTY_INTERNAL',
        installationScope: 'STORE',
        countryCode: 'DZ',
        permissions: [],
      },
    });
    expect(containsSensitiveKey(ALGERIA_COMMERCE_PACK_APP_DEFINITION)).toBe(false);
  });
});
