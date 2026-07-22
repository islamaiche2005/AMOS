import { NoestProvider } from './noest.provider';
import { ShippingProviderContext } from '../interfaces/shipping-provider.interface';

describe('NoestProvider', () => {
  let provider: NoestProvider;

  const mockContext: ShippingProviderContext = {
    tenantId: 'test-tenant',
    environment: 'PRODUCTION',
    configuration: { isProduction: true, apiKey: 'dummy' },
    credentials: {
      apiUrl: 'https://api.noest.dz',
      apiToken: 'mock-token',
      userGuid: 'mock-guid',
    }
  };

  beforeEach(() => {
    provider = new NoestProvider();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should initialize with correct metadata', () => {
    expect(provider.providerId).toBe('NOEST');
    expect(provider.metadata.name).toBe('Noest');
  });

  describe('createShipment', () => {
    it('should map payload and return tracking number on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ trackingNumber: 'NOEST-123' }),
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
        'https://api.noest.dz/create_shipment',
        expect.objectContaining({
          method: 'POST',
          headers: expect.any(Headers),
          body: expect.stringContaining('"id_Externe":"ORD-1"'), // Based on Procolis mapper logic
        })
      );
      expect(result.trackingNumber).toBe('NOEST-123');
      expect(result.status).toBe('CREATED');
    });
  });
});
