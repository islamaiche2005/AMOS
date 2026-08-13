import { sanitizeSensitiveData } from './sensitive-data-sanitizer';

const SENSITIVE_LABEL =
  '(?:access[_\\s-]*token|refresh[_\\s-]*token|api[_\\s-]*(?:key|secret)|client[_\\s-]*secret|webhook[_\\s-]*secret|private[_\\s-]*key|signing[_\\s-]*key|secret[_\\s-]*key|password|authorization|cookie|credentials?)';
const PII_LABEL = '(?:customer[_\\s-]*name|full[_\\s-]*name|phone|address|street|email)';

export function redactSensitiveText(value: string): string {
  return value
    .replace(new RegExp(`\\b(${SENSITIVE_LABEL})(\\s*[:=]\\s*)([^,;\\s}\\]]+)`, 'gi'), '$1$2[REDACTED]')
    .replace(new RegExp(`\\b(${PII_LABEL})(\\s*[:=]\\s*)([^,;}\\]]+)`, 'gi'), '$1$2[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^:\s/]+:)[^@\s/]+@/gi, '$1[REDACTED]@')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/(?<!\d)(?:\+?213|0)[5-7](?:[ .-]?\d){8}(?!\d)/g, '[REDACTED_PHONE]');
}

export function safePersistedErrorMessage(
  error: unknown,
  fallback = 'Operation failed',
  maxLength = 255,
): string {
  const raw = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : fallback;
  return redactSensitiveText(raw || fallback).slice(0, maxLength);
}

export function normalizePersistedError(
  error: unknown,
  metadata?: Record<string, unknown>,
): Record<string, unknown> {
  const name = error instanceof Error && error.name ? error.name : 'Error';
  const statusCode = typeof (error as any)?.status === 'number'
    ? (error as any).status
    : typeof (error as any)?.statusCode === 'number'
      ? (error as any).statusCode
      : undefined;
  return sanitizeSensitiveData({
    name,
    message: safePersistedErrorMessage(error),
    ...(statusCode ? { statusCode } : {}),
    ...(metadata ? { metadata } : {}),
  });
}
