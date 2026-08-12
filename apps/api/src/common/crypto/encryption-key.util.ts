export function isValidEncryptionKeyMaterial(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (/^[0-9a-fA-F]{64}$/.test(value)) return true;
  if (/^[A-Za-z0-9+/]{43}=$/.test(value)) {
    return Buffer.from(value, 'base64').length === 32;
  }
  return Buffer.byteLength(value, 'utf8') === 32;
}
