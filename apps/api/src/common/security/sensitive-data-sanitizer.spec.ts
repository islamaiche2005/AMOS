import { sanitizeSensitiveData } from './sensitive-data-sanitizer';

describe('sanitizeSensitiveData', () => {
  it('redacts nested case and separator variants without mutating the source', () => {
    const source = { Access_Token: 'a', nested: { 'REFRESH-token': 'b', SetCookie: 'c', normal: 'ok' } } as any;
    const result = sanitizeSensitiveData(source);
    expect(result).toEqual({ Access_Token: '[REDACTED]', nested: { 'REFRESH-token': '[REDACTED]', SetCookie: '[REDACTED]', normal: 'ok' } });
    expect(source.nested['REFRESH-token']).toBe('b');
    expect(result).not.toBe(source);
  });
});
