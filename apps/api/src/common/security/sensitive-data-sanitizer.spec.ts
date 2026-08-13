import { containsSensitiveKey, sanitizeSensitiveData } from './sensitive-data-sanitizer';

describe('sanitizeSensitiveData', () => {
  it('redacts nested case and separator variants without mutating the source', () => {
    const source = { Access_Token: 'a', nested: { 'REFRESH-token': 'b', SetCookie: 'c', normal: 'ok' } } as any;
    const result = sanitizeSensitiveData(source);
    expect(result).toEqual({ Access_Token: '[REDACTED]', nested: { 'REFRESH-token': '[REDACTED]', SetCookie: '[REDACTED]', normal: 'ok' } });
    expect(source.nested['REFRESH-token']).toBe('b');
    expect(result).not.toBe(source);
  });

  it.each([
    'privateKey', 'private_key', 'providerPrivateKey', 'signingKey', 'SIGNING_KEY',
    'secretKey', 'clientSecret', 'webhookSecret', 'authorization', 'bearer',
    'credential', 'credentials', 'certificatePrivateKeyMaterial', 'providerSecretConfig',
  ])('redacts sensitive key variant %s', (key) => {
    expect(sanitizeSensitiveData({ [key]: 'sensitive' })).toEqual({ [key]: '[REDACTED]' });
  });

  it('supports arrays, nulls, primitives, and opaque references without over-redacting', () => {
    const source = [{ private_key: 'sensitive' }, null, 'value', { apiKeyReferenceId: 'secret-ref-1', monkey: 'ok' }];
    expect(sanitizeSensitiveData(source)).toEqual([
      { private_key: '[REDACTED]' }, null, 'value', { apiKeyReferenceId: 'secret-ref-1', monkey: 'ok' },
    ]);
    expect(containsSensitiveKey(source)).toBe(true);
    expect(containsSensitiveKey({
      apiKeyReferenceId: 'secret-ref-1', tokenExpiry: '2026-08-12', credentialType: 'oauth', retries: 3,
    })).toBe(false);
  });
});
