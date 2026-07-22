import { EcotrackProvider } from './ecotrack.provider';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

describe('EcotrackProvider', () => {
  let provider: EcotrackProvider;

  const mockContext: ShippingProviderContext = {
    tenantId: 'test-tenant',
    environment: 'SANDBOX',
    configuration: { isProduction: false, apiKey: 'dummy' },
    credentials: {
      apiUrl: 'https://test.ecotrack.dz',
      apiToken: 'mock-token',
    }
  };

  beforeEach(() => {
    provider = new EcotrackProvider();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should initialize with correct metadata', () => {
    expect(provider.providerId).toBe('ECOTRACK');
    expect(provider.metadata.name).toBe('Ecotrack');
  });

  describe('createShipment', () => {
    it('should map payload and return tracking number on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true, tracking: 'ECO-123' }),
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
        'https://test.ecotrack.dz/api/v1/create/order',
        expect.objectContaining({
          method: 'POST',
          headers: expect.any(Headers),
          body: expect.stringContaining('"reference":"ORD-1"'),
        })
      );
      expect(result.trackingNumber).toBe('ECO-123');
      expect(result.status).toBe('CREATED');
    });

    it('should throw an error if Ecotrack API returns success false', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: false, message: 'Invalid wilaya' }),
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

      await expect(provider.createShipment(mockContext, payload)).rejects.toThrow('Ecotrack create error: Invalid wilaya');
    });
  });

  describe('trackShipment', () => {
    it('should fetch tracking data and map status correctly', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ tracking: 'ECO-123', status: 'Livré' }),
      });

      const result = await provider.trackShipment(mockContext, 'ECO-123');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://test.ecotrack.dz/api/v1/get/order?tracking=ECO-123',
        expect.objectContaining({ method: 'GET' })
      );
      expect(result.trackingNumber).toBe('ECO-123');
      expect(result.status).toBe('DELIVERED'); // mapped by EcotrackMapper
    });
  });
});
