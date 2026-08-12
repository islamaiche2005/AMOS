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
]);

function normalizedKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(normalizedKey(key));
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
