import { ALGERIAN_WILAYAS } from '@amos/shared';
import { CurrencyCode } from '@prisma/client';
import {
  AlgeriaCommune,
  AlgeriaDeliveryMode,
  AlgeriaWilaya,
} from './algeria-commerce-pack.types';

const codeString = (code: number) => code.toString().padStart(2, '0');

export const ALGERIA_WILAYAS: readonly AlgeriaWilaya[] = Object.freeze(
  ALGERIAN_WILAYAS.map((wilaya) => Object.freeze({
    id: `dz-wilaya-${codeString(wilaya.code)}`,
    code: wilaya.code,
    codeString: codeString(wilaya.code),
    nameAr: wilaya.nameAr,
    nameFr: wilaya.nameFr,
    nameLatin: wilaya.nameEn,
  })),
);

// No authoritative commune dataset is currently present in AMOS. Keep the
// relationship typed and fail closed until separately reviewed data is added.
export const ALGERIA_COMMUNES: readonly AlgeriaCommune[] = Object.freeze([]);

export const ALGERIA_DEFAULT_CURRENCY = CurrencyCode.DZD;

export const ALGERIA_COMMERCE_PACK_APP_DEFINITION = Object.freeze({
  key: 'amos.algeria-commerce-pack',
  name: 'Algeria Commerce Pack',
  version: '1.0.0',
  manifest: Object.freeze({
    kind: 'FIRST_PARTY_INTERNAL',
    installationScope: 'STORE',
    countryCode: 'DZ',
    permissions: Object.freeze([]),
    capabilities: Object.freeze([
      'commerce.location.wilaya',
      'commerce.location.commune',
      'commerce.phone.normalize',
      'commerce.currency.default',
      'commerce.delivery-mode.resolve',
    ]),
    defaults: Object.freeze({
      currency: ALGERIA_DEFAULT_CURRENCY,
      deliveryModes: Object.freeze(Object.values(AlgeriaDeliveryMode)),
    }),
  }),
});
