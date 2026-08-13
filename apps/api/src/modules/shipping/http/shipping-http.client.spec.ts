import { ShippingHttpClient } from './shipping-http.client';

describe('ShippingHttpClient safe logging', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs only method, provider host, status, and duration without headers, query, or bodies', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: jest.fn().mockResolvedValue({ customerName: 'Response Name', phone: '0666000000' }),
      text: jest.fn(),
    } as any);
    const client = new ShippingHttpClient({
      baseUrl: 'https://carrier.example.com',
      defaultHeaders: { Authorization: 'Bearer sensitive-token', Cookie: 'session=sensitive' },
      enableRequestLogging: true,
    });
    const log = jest.spyOn((client as any).logger, 'log').mockImplementation();

    await client.post('/shipments?customer=SensitiveQuery', {
      customerName: 'Sensitive Name', phone: '0555000000', address: 'Sensitive Street',
    });

    const serializedLogs = JSON.stringify(log.mock.calls);
    expect(serializedLogs).toContain('carrier.example.com');
    expect(serializedLogs).toContain('200');
    for (const forbidden of [
      'SensitiveQuery', 'Sensitive Name', '0555000000', 'Sensitive Street',
      'Response Name', '0666000000', 'sensitive-token', 'session=sensitive',
      'Authorization', 'Cookie',
    ]) {
      expect(serializedLogs).not.toContain(forbidden);
    }
  });
});
