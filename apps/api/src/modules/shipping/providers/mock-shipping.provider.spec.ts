import { MockShippingProvider } from './mock-shipping.provider';
import { NormalizedCourierShipmentRequest } from '../interfaces/shipping-provider.interface';

describe('MockShippingProvider P1-8 adapter behavior', () => {
  const provider = new MockShippingProvider();
  const context: any = {
    tenantId: 'tenant-1',
    environment: 'SANDBOX',
    configuration: { isProduction: false, apiKey: '' },
    credentials: {},
  };
  const request: NormalizedCourierShipmentRequest = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    shipmentId: 'shipment-1',
    idempotencyKey: 'shipment-1',
    orderId: 'order-1',
    recipientName: 'Recipient',
    phone: '0550000000',
    address: 'Address',
    wilaya: 'wilaya-16',
    commune: 'commune-1',
    deliveryMode: 'HOME',
    isCod: true,
    codAmount: 1500,
    currency: 'DZD',
    warehouse: { id: 'warehouse-1', code: 'WH-1', name: 'Main' },
    courierAccountId: 'account-1',
    packages: [{}],
    items: [{ sku: 'SKU-1', name: 'Item', quantity: 1 }],
  };

  it('creates deterministic separate provider and tracking references', async () => {
    const first = await provider.createShipment(context, request);
    const second = await provider.createShipment(context, request);
    expect(second).toEqual(first);
    expect(first.providerShipmentId).toMatch(/^MOCK-/);
    expect(first.trackingNumber).toMatch(/^MOCK-TRACK-/);
    expect(first.providerShipmentId).not.toBe(first.trackingNumber);
  });

  it('fails configuration-free legacy calls without an idempotency key', async () => {
    await expect(provider.createShipment(context, {
      orderId: 'order-1', recipientName: 'x', phone: 'x', address: 'x',
      wilaya: 'x', commune: '', isCod: false, codAmount: 0, packages: [],
    })).rejects.toThrow('idempotency key');
  });

  it('normalizes only explicitly supported raw statuses', () => {
    expect(provider.normalizeStatus('waiting-pickup')).toBe('WAITING_PICKUP');
    expect(provider.normalizeStatus('provider_private_state')).toBeNull();
  });

  it('does not perform network access for creation or status fixtures', async () => {
    await expect(provider.createShipment(context, request)).resolves.toMatchObject({
      status: 'WAITING_PICKUP',
    });
    await expect(provider.trackShipment(context, 'MOCK-TRACK-1')).resolves.toMatchObject({
      status: 'IN_TRANSIT',
    });
  });
});
