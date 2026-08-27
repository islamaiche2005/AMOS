const LEGACY_DEFAULT_ORIGIN = 'http://localhost:3000';

export const AMOS_DEVELOPMENT_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
] as const;

export function resolveCorsOrigins(
  configuredOrigins: string | undefined,
  nodeEnv: string,
): string[] {
  const configured = (configuredOrigins?.trim() || LEGACY_DEFAULT_ORIGIN)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const origins = nodeEnv === 'development'
    ? [...configured, ...AMOS_DEVELOPMENT_ORIGINS]
    : configured;

  return [...new Set(origins)];
}
