import { MaystroProvider } from './maystro.provider';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

describe('MaystroProvider', () => {
  let provider: MaystroProvider;

  const mockContext: ShippingProviderContext = {
    tenantId: 'test-tenant',
    environment: 'PRODUCTION',
    configuration: { isProduction: true, apiKey: 'dummy' },
    credentials: {
      apiUrl: 'https://backend.maystro-delivery.com/api/',
      apiToken: 'mock-token',
    }
  };

  beforeEach(() => {
    provider = new MaystroProvider();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should initialize with correct metadata', () => {
    expect(provider.providerId).toBe('MAYSTRO');
    expect(provider.metadata.name).toBe('Maystro');
  });

  describe('createShipment', () => {
    it('should map payload and return tracking number on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ tracking: 'MAY-123' }),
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
        'https://backend.maystro-delivery.com/api/stores/orders',
        expect.objectContaining({
          method: 'POST',
          headers: expect.any(Headers),
          body: expect.stringContaining('"external_order_id":"ORD-1"'),
        })
      );
      expect(result.trackingNumber).toBe('MAY-123');
      expect(result.status).toBe('CREATED');
    });
  });

  describe('trackShipment', () => {
    it('should fetch tracking data and map status correctly', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ tracking: 'MAY-123', status: 'Livré' }),
      });

      const result = await provider.trackShipment(mockContext, 'MAY-123');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://backend.maystro-delivery.com/api/stores/orders/MAY-123',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result.trackingNumber).toBe('MAY-123');
      expect(result.status).toBe('DELIVERED');
    });
  });
});
