import { YalidineProvider } from './yalidine.provider';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

describe('YalidineProvider', () => {
  let provider: YalidineProvider;

  const mockContext: ShippingProviderContext = {
    tenantId: 'test-tenant',
    environment: 'PRODUCTION',
    configuration: { isProduction: true, apiKey: 'dummy' },
    credentials: {
      apiUrl: 'https://api.yalidine.app',
      apiId: 'mock-id',
      apiToken: 'mock-token',
    }
  };

  beforeEach(() => {
    provider = new YalidineProvider();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should initialize with correct metadata', () => {
    expect(provider.providerId).toBe('YALIDINE');
    expect(provider.metadata.name).toBe('Yalidine');
  });

  describe('createShipment', () => {
    it('should map payload and return tracking number on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ 'ORD-1': { success: 'true', tracking: 'YAL-123', label: 'url' } }),
      });

      const payload = {
        orderId: 'ORD-1',
        recipientName: 'John Doe',
        phone: '0555555555',
        address: '123 Main St',
        wilaya: '16',
        commune: 'Alger Centre',
        isCod: true,
        codAmount: 5000,
        packages: []
      };

      const result = await provider.createShipment(mockContext, payload);

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.yalidine.app/v1/parcels/',
        expect.objectContaining({
          method: 'POST',
          headers: expect.any(Headers),
          body: expect.stringContaining('"order_id":"ORD-1"'),
        })
      );
      expect(result.trackingNumber).toBe('YAL-123');
      expect(result.status).toBe('CREATED');
    });
  });

  describe('trackShipment', () => {
    it('should fetch tracking data and map status correctly', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ total_data: 1, data: [{ tracking: 'YAL-123', status: 'Livré' }] }),
      });

      const result = await provider.trackShipment(mockContext, 'YAL-123');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.yalidine.app/v1/parcels/YAL-123',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result.trackingNumber).toBe('YAL-123');
      expect(result.status).toBe('DELIVERED');
    });
  });
});
