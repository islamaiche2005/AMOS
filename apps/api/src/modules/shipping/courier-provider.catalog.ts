import {
  CourierCapability,
  CourierCredentialFieldDefinition,
  ProviderVerificationStatus,
} from './interfaces/shipping-provider.interface';

export interface CourierProviderCatalogEntry {
  code: string;
  displayName: string;
  verificationStatus: ProviderVerificationStatus;
  capabilities: readonly CourierCapability[];
  credentialFields: readonly CourierCredentialFieldDefinition[];
}

const NO_VERIFIED_CAPABILITIES: readonly CourierCapability[] = Object.freeze([]);
const NO_VERIFIED_CREDENTIAL_FIELDS: readonly CourierCredentialFieldDefinition[] = Object.freeze([]);

const unverifiedExternal = (
  code: string,
  displayName: string,
): CourierProviderCatalogEntry => Object.freeze({
  code,
  displayName,
  verificationStatus: 'UNVERIFIED_EXTERNAL' as const,
  capabilities: NO_VERIFIED_CAPABILITIES,
  credentialFields: NO_VERIFIED_CREDENTIAL_FIELDS,
});

/**
 * Canonical provider metadata used by account management and operation gates.
 * External adapter source is repository evidence only, not proof of a current
 * production contract, so external capabilities and credential schemas remain
 * intentionally empty until an official verification batch approves them.
 */
export const COURIER_PROVIDER_CATALOG: readonly CourierProviderCatalogEntry[] = Object.freeze([
  Object.freeze({
    code: 'MOCK',
    displayName: 'AMOS Mock Courier',
    verificationStatus: 'VERIFIED_INTERNAL' as const,
    capabilities: Object.freeze<CourierCapability[]>([
      'TEST_CREDENTIALS',
      'QUOTE_RATES',
      'CREATE_SHIPMENT',
      'TRACK_SHIPMENT',
      'CANCEL_SHIPMENT',
      'UPDATE_SHIPMENT',
      'GET_LABEL',
      'HOME_DELIVERY',
      'STOP_DESK',
      'LOCATIONS',
    ]),
    credentialFields: NO_VERIFIED_CREDENTIAL_FIELDS,
  }),
  unverifiedExternal('DHD', 'DHD'),
  unverifiedExternal('ECOTRACK', 'Ecotrack'),
  unverifiedExternal('EMS', 'EMS'),
  unverifiedExternal('MAYSTRO', 'Maystro'),
  unverifiedExternal('NOEST', 'Noest'),
  unverifiedExternal('YALIDINE', 'Yalidine'),
  unverifiedExternal('ZREXPRESS', 'ZR Express'),
]);
