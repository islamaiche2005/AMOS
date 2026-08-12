import 'reflect-metadata';
import { validate } from './env.validation';

describe('environment validation', () => {
  const base = { NODE_ENV: 'test', DATABASE_URL: 'postgresql://localhost/test', JWT_SECRET: 'jwt-secret' };

  it('requires a valid ENCRYPTION_KEY at startup', () => {
    expect(() => validate({ ...base, ENCRYPTION_KEY: 'short' })).toThrow(/ENCRYPTION_KEY/);
    expect(validate({ ...base, ENCRYPTION_KEY: 'a'.repeat(64) }).ENCRYPTION_KEY).toHaveLength(64);
  });
});
