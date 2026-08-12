import { BadRequestException } from '@nestjs/common';
import { CredentialCryptoService, CredentialValueClassification } from './credential-crypto.service';

describe('CredentialCryptoService', () => {
  const encryption = {
    encrypt: jest.fn((value: string) => `encrypted:${value}`),
    decrypt: jest.fn((value: string) => value === validCiphertext ? 'plain' : (() => { throw new Error('bad'); })()),
  } as any;
  const validCiphertext = 'v1:MTIzNDU2Nzg5MDEy:MTIzNDU2Nzg5MDEyMzQ1Ng==:Y2lwaGVydGV4dA==';
  let service: CredentialCryptoService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CredentialCryptoService(encryption);
  });

  it('classifies plaintext, valid ciphertext, and malformed versioned values', () => {
    expect(service.classify('legacy-token')).toBe(CredentialValueClassification.PLAINTEXT);
    expect(service.classify(validCiphertext)).toBe(CredentialValueClassification.ENCRYPTED);
    expect(service.classify('v1:not-valid')).toBe(CredentialValueClassification.MALFORMED_ENCRYPTED);
  });

  it('encrypts plaintext, preserves valid ciphertext, and rejects malformed ciphertext', () => {
    expect(service.protect('new-token')).toBe('encrypted:new-token');
    expect(service.protect(validCiphertext)).toBe(validCiphertext);
    expect(encryption.encrypt).toHaveBeenCalledTimes(1);
    expect(() => service.protect('v1:not-valid')).toThrow(BadRequestException);
  });

  it('decrypts only at the connector-use boundary while allowing transitional plaintext reads', () => {
    expect(service.revealForConnectorUse(validCiphertext)).toBe('plain');
    expect(service.revealForConnectorUse('legacy-token')).toBe('legacy-token');
  });
});
