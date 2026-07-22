import { ZRExpressProvider } from './zr-express.provider';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

describe('ZRExpressProvider', () => {
  let provider: ZRExpressProvider;

  const mockContext: ShippingProviderContext = {
    tenantId: 'test-tenant',
    environment: 'PRODUCTION',
    configuration: { isProduction: true, apiKey: 'dummy' },
    credentials: {
      apiUrl: 'https://procolis.com/api_v1',
      apiId: 'mock-key',
      apiToken: 'mock-token',
    }
  };

  beforeEach(() => {
    provider = new ZRExpressProvider();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should initialize with correct metadata', () => {
    expect(provider.providerId).toBe('ZREXPRESS');
    expect(provider.metadata.name).toBe('ZRExpress');
  });

  describe('createShipment', () => {
    it('should map payload and return tracking number on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => 'ZR-123',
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
        'https://procolis.com/api_v1/add_colis',
        expect.objectContaining({
          method: 'POST',
          headers: expect.any(Headers),
          body: expect.stringContaining('"id_Externe":"ORD-1"'),
        })
      );
      expect(result.trackingNumber).toBe('ZR-123');
      expect(result.status).toBe('CREATED');
    });
  });

  describe('trackShipment', () => {
    it('should fetch tracking data and map status correctly', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => [{ Tracking: 'ZR-123', Statut: 'Livré' }],
      });

      const result = await provider.trackShipment(mockContext, 'ZR-123');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://procolis.com/api_v1/suivi_colis?Tracking=ZR-123',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result.trackingNumber).toBe('ZR-123');
      expect(result.status).toBe('DELIVERED');
    });
  });
});
