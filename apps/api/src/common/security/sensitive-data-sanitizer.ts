const SENSITIVE_KEYS = new Set([
  'accesstoken',
  'refreshtoken',
  'authorization',
  'apikey',
  'apisecret',
  'secret',
  'password',
  'passwordhash',
  'cookie',
  'cookies',
  'setcookie',
  'token',
  'clientsecret',
  'webhooksecret',
  'otp',
  'csrftoken',
  'privatekey',
  'privatepem',
  'signingkey',
  'secretkey',
  'credential',
  'credentials',
  'bearer',
  'certificateprivatekey',
  'certificateprivatekeymaterial',
  'keymaterial',
]);

const SENSITIVE_KEY_FRAGMENTS = [
  'accesstoken',
  'refreshtoken',
  'authorization',
  'apikey',
  'apisecret',
  'clientsecret',
  'webhooksecret',
  'privatekey',
  'privatepem',
  'signingkey',
  'secretkey',
  'credential',
  'bearer',
  'certificateprivate',
  'keymaterial',
];

const SAFE_REFERENCE_SUFFIXES = ['referenceid', 'reference', 'refid', 'ref'];
const SENSITIVE_EDGE_TERMS = ['password', 'secret', 'token', 'credential', 'credentials'];
const SAFE_SENSITIVE_METADATA_SUFFIXES = [
  'expiry',
  'expiresat',
  'expiration',
  'status',
  'type',
  'lastfour',
];

function normalizedKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function isSensitiveKey(key: string): boolean {
  const normalized = normalizedKey(key);
  if (SAFE_REFERENCE_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) {
    return false;
  }
  if (SAFE_SENSITIVE_METADATA_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) {
    return false;
  }
  const terms = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return SENSITIVE_KEYS.has(normalized) ||
    SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment)) ||
    SENSITIVE_EDGE_TERMS.some((term) => terms.includes(term)) ||
    SENSITIVE_EDGE_TERMS.some((term) =>
      normalized.endsWith(term) || normalized.endsWith(`${term}value`),
    );
}

export function containsSensitiveKey(value: unknown): boolean {
  const seen = new WeakSet<object>();

  const inspect = (input: unknown): boolean => {
    if (input === null || typeof input !== 'object') return false;
    if (seen.has(input)) return false;
    seen.add(input);
    if (Array.isArray(input)) return input.some(inspect);
    return Object.entries(input).some(([key, child]) =>
      isSensitiveKey(key) || inspect(child),
    );
  };

  return inspect(value);
}

export function sanitizeSensitiveData<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();

  const clone = (input: any): any => {
    if (input === null || typeof input !== 'object') return input;
    if (input instanceof Date) return input.toISOString();
    if (seen.has(input)) return '[Circular]';
    if (!Array.isArray(input) && typeof input.toJSON === 'function') {
      return clone(input.toJSON());
    }

    if (Array.isArray(input)) {
      const result: unknown[] = [];
      seen.set(input, result);
      for (const item of input) result.push(clone(item));
      return result;
    }

    const result: Record<string, unknown> = {};
    seen.set(input, result);
    for (const [key, child] of Object.entries(input)) {
      result[key] = isSensitiveKey(key) ? '[REDACTED]' : clone(child);
    }
    return result;
  };

  return clone(value) as T;
}
