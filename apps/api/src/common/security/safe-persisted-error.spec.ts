import { normalizePersistedError, safePersistedErrorMessage } from './safe-persisted-error';

describe('safe persisted errors', () => {
  it('redacts labelled secrets, bearer values, and URL passwords from messages', () => {
    const message = safePersistedErrorMessage(
      'request failed authorization=Bearer-token password=hunter2 at postgresql://user:dbpass@localhost/db Bearer abc.def',
    );
    expect(message).toContain('authorization=[REDACTED]');
    expect(message).toContain('password=[REDACTED]');
    expect(message).toContain('postgresql://user:[REDACTED]@localhost/db');
    expect(message).toContain('Bearer [REDACTED]');
    expect(message).not.toContain('hunter2');
    expect(message).not.toContain('dbpass');
    expect(message).not.toContain('abc.def');
  });

  it('normalizes nested metadata without stack traces or request secrets', () => {
    const error = Object.assign(new Error('provider failed api_key=live-key'), {
      status: 503,
      stack: 'stack with live-key',
    });
    const result = normalizePersistedError(error, {
      request: { headers: { Authorization: 'Bearer token', Cookie: 'session=1' }, privateKey: 'pem' },
      correlationId: 'correlation-1',
    });
    expect(result).toEqual(expect.objectContaining({ name: 'Error', statusCode: 503 }));
    expect(JSON.stringify(result)).not.toContain('live-key');
    expect(JSON.stringify(result)).not.toContain('Bearer token');
    expect(JSON.stringify(result)).not.toContain('session=1');
    expect(JSON.stringify(result)).not.toContain('stack with');
  });

  it('redacts labelled and recognizable customer PII from provider messages', () => {
    const message = safePersistedErrorMessage(
      'address=Sensitive Street; customer_name=Sensitive Name; email=user@example.com phone=0555000000',
    );
    expect(message).not.toContain('Sensitive Street');
    expect(message).not.toContain('Sensitive Name');
    expect(message).not.toContain('user@example.com');
    expect(message).not.toContain('0555000000');
  });
});
