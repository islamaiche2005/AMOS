import { AMOS_DEVELOPMENT_ORIGINS, resolveCorsOrigins } from './cors-origins';

describe('resolveCorsOrigins', () => {
  it('allows only the two explicit AMOS local web origins by default in development', () => {
    expect(resolveCorsOrigins(undefined, 'development')).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
    expect(AMOS_DEVELOPMENT_ORIGINS).not.toContain('http://localhost:3002');
    expect(AMOS_DEVELOPMENT_ORIGINS).not.toContain('*');
  });

  it('preserves configured development origins and adds the explicit AMOS local origins', () => {
    expect(resolveCorsOrigins(
      ' https://preview.amos.example , http://localhost:3000 ',
      'development',
    )).toEqual([
      'https://preview.amos.example',
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
  });

  it('does not add development origins in production', () => {
    expect(resolveCorsOrigins('https://app.amos.example', 'production'))
      .toEqual(['https://app.amos.example']);
  });

  it('preserves the existing fallback outside development', () => {
    expect(resolveCorsOrigins(undefined, 'production'))
      .toEqual(['http://localhost:3000']);
  });

  it('trims, removes empty entries, and deduplicates exact origins', () => {
    expect(resolveCorsOrigins(
      'http://localhost:3001,,http://localhost:3001',
      'development',
    )).toEqual([
      'http://localhost:3001',
      'http://localhost:3000',
    ]);
  });
});
