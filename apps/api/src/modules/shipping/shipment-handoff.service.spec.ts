import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryType,
  FulfillmentStatus,
  PaymentStatus,
  ShipmentStatus,
  ShipmentSyncJobStatus,
  ShipmentSyncJobType,
} from '@prisma/client';
import { ShipmentHandoffService } from './shipment-handoff.service';

describe('ShipmentHandoffService', () => {
  const scope = { tenantId: 'tenant-1', storeId: 'store-1', actorId: 'user-1' };
  const warehouse = {
    id: 'warehouse-1', tenantId: 'tenant-1', storeId: 'store-1',
    name: 'Main', code: 'WH-1', isActive: true, deletedAt: null,
  };
  const account = {
    id: 'account-1', tenantId: 'tenant-1', providerId: 'provider-1',
    warehouseId: 'warehouse-1', warehouse, enabled: true,
    apiCredentials: 'encrypted',
    provider: { id: 'provider-1', code: 'MOCK', name: 'Local Mock', enabled: true },
  };
  const order = {
    id: 'order-1', tenantId: 'tenant-1', storeId: 'store-1',
    warehouseId: 'warehouse-1', warehouse,
    deliveryType: DeliveryType.HOME,
    paymentStatus: PaymentStatus.UNPAID,
    total: 1500,
    currency: 'DZD',
    address: {
      tenantId: 'tenant-1', customerName: 'Recipient', customerPhone: '0550000000',
      customerPhone2: null, address: 'Address', wilayaId: 'wilaya-16', communeId: 'commune-1',
    },
    items: [{ sku: 'SKU-1', productName: 'Item', quantity: 1 }],
    fulfillment: {
      tenantId: 'tenant-1', storeId: 'store-1', warehouseId: 'warehouse-1',
      status: FulfillmentStatus.READY,
    },
  };
  const shipment = {
    id: 'shipment-1', tenantId: 'tenant-1', orderId: 'order-1',
    courierAccountId: 'account-1', providerId: 'provider-1',
    providerShipmentId: null, providerRawStatus: null,
    canonicalStatus: ShipmentStatus.CREATED,
    packages: [{ id: 'package-1', packageNumber: 1, trackingNumber: null }],
    syncJobs: [],
  };
  const job = {
    id: 'job-1', shipmentId: 'shipment-1', providerId: 'provider-1', accountId: 'account-1',
    jobType: ShipmentSyncJobType.CREATE, status: ShipmentSyncJobStatus.PENDING,
    attempts: 0, maxAttempts: 3, nextRetryAt: null,
  };

  let tx: any;
  let prisma: any;
  let manager: any;
  let transitions: any;
  let encryption: any;
  let service: ShipmentHandoffService;

  beforeEach(() => {
    tx = {
      courierAccount: { findFirst: jest.fn().mockResolvedValue(account) },
      storeShippingProvider: { findFirst: jest.fn().mockResolvedValue({ id: 'store-provider-1' }) },
      order: { findFirst: jest.fn().mockResolvedValue(order) },
      shipment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ ...shipment }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      shipmentPackage: {
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      shipmentSyncJob: {
        create: jest.fn().mockResolvedValue(job),
        update: jest.fn().mockResolvedValue({ ...job, status: ShipmentSyncJobStatus.SUCCESS }),
      },
    };
    prisma = {
      $transaction: jest.fn(async (callback: (client: any) => unknown) => callback(tx)),
      warehouse: { findFirst: jest.fn().mockResolvedValue({ id: 'warehouse-1' }) },
      storeShippingProvider: { findMany: jest.fn(), findFirst: jest.fn().mockResolvedValue({ id: 'sp-1' }) },
      courierAccount: { findMany: jest.fn(), findFirst: jest.fn().mockResolvedValue(account) },
      shipmentSyncJob: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      shipment: { findFirst: jest.fn() },
    };
    manager = {
      isRegistered: jest.fn((code: string) => code === 'MOCK'),
      supportsCapability: jest.fn((code: string) => code === 'MOCK'),
      getProviderProfile: jest.fn((code: string) => ({
        code,
        capabilities: ['CREATE_SHIPMENT', 'TRACK_SHIPMENT', 'HOME_DELIVERY', 'STOP_DESK'],
      })),
      createShipmentWithContext: jest.fn().mockResolvedValue({
        providerShipmentId: 'MOCK-REF-1', trackingNumber: 'MOCK-TRACK-1', status: 'WAITING_PICKUP',
      }),
      getShipmentStatusWithContext: jest.fn(),
      normalizeStatus: jest.fn((_: string, raw: string) => raw === 'WAITING_PICKUP' ? ShipmentStatus.WAITING_PICKUP : null),
    };
    transitions = { transitionShipment: jest.fn().mockResolvedValue({}) };
    encryption = { decrypt: jest.fn().mockReturnValue('{"apiToken":"secret"}') };
    service = new ShipmentHandoffService(
      prisma,
      manager,
      encryption,
      { get: jest.fn().mockReturnValue('development') } as any,
      transitions,
      { logAction: jest.fn().mockResolvedValue(undefined) } as any,
    );
  });

  it('prepares a READY exact-scope shipment and durable CREATE job', async () => {
    const prepared = await (service as any).prepare(scope, 'order-1', 'account-1');
    expect(prepared).toMatchObject({
      shipmentId: 'shipment-1', courierAccountId: 'account-1', providerCode: 'MOCK', shouldSubmit: true,
    });
    expect(tx.shipment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tenantId: 'tenant-1', orderId: 'order-1', warehouseId: 'warehouse-1',
        courierAccountId: 'account-1', canonicalStatus: ShipmentStatus.CREATED,
      }),
    }));
    expect(tx.shipmentSyncJob.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ jobType: ShipmentSyncJobType.CREATE, accountId: 'account-1' }),
    });
    expect(prepared.request).toMatchObject({
      idempotencyKey: 'shipment-1', deliveryMode: 'HOME', codAmount: 1500, currency: 'DZD',
    });
    expect(prepared.request).not.toHaveProperty('credentials');
    expect(prepared.request).not.toHaveProperty('apiCredentials');
  });

  it('rejects non-READY fulfillment before shipment creation', async () => {
    tx.order.findFirst.mockResolvedValue({
      ...order, fulfillment: { ...order.fulfillment, status: FulfillmentStatus.PACKED },
    });
    await expect((service as any).prepare(scope, 'order-1', 'account-1')).rejects.toThrow('must be READY');
    expect(tx.shipment.create).not.toHaveBeenCalled();
  });

  it('rejects cross-store order access without fallback', async () => {
    tx.order.findFirst.mockResolvedValue(null);
    await expect((service as any).prepare(scope, 'order-foreign', 'account-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects cross-warehouse courier accounts', async () => {
    tx.courierAccount.findFirst.mockResolvedValue({
      ...account,
      warehouseId: 'warehouse-2',
      warehouse: { ...warehouse, id: 'warehouse-2', storeId: 'store-2' },
    });
    await expect((service as any).prepare(scope, 'order-1', 'account-1')).rejects.toThrow('warehouse scope');
  });

  it('rejects disabled or missing and null-warehouse accounts', async () => {
    tx.courierAccount.findFirst.mockResolvedValueOnce(null);
    await expect((service as any).prepare(scope, 'order-1', 'account-1')).rejects.toBeInstanceOf(NotFoundException);
    tx.courierAccount.findFirst.mockResolvedValueOnce({ ...account, warehouseId: null, warehouse: null });
    await expect((service as any).prepare(scope, 'order-1', 'account-1')).rejects.toThrow('explicit warehouse');
  });

  it('rejects a provider that is not enabled for the exact store', async () => {
    tx.storeShippingProvider.findFirst.mockResolvedValue(null);
    await expect((service as any).prepare(scope, 'order-1', 'account-1')).rejects.toThrow('not enabled for this store');
  });

  it('rejects an unsupported delivery mode before creating a shipment', async () => {
    tx.order.findFirst.mockResolvedValue({ ...order, deliveryType: DeliveryType.OFFICE });
    manager.supportsCapability.mockImplementation(
      (code: string, capability: string) => code === 'MOCK' && capability !== 'STOP_DESK',
    );
    await expect((service as any).prepare(scope, 'order-1', 'account-1'))
      .rejects.toThrow('OPERATION_NOT_SUPPORTED');
    expect(tx.shipment.create).not.toHaveBeenCalled();
  });

  it('lists only enabled exact-warehouse accounts with an allowed adapter', async () => {
    prisma.storeShippingProvider.findMany.mockResolvedValue([
      { shippingProvider: { code: 'MOCK' } },
      { shippingProvider: { code: 'DHD' } },
    ]);
    prisma.courierAccount.findMany.mockResolvedValue([
      account,
      { ...account, id: 'dhd-account', provider: { ...account.provider, code: 'DHD' } },
    ]);
    await expect(service.listEligibleAccounts('tenant-1', 'store-1', 'warehouse-1')).resolves.toEqual([
      expect.objectContaining({ id: 'account-1', provider: expect.objectContaining({ code: 'MOCK' }) }),
    ]);
    expect(prisma.courierAccount.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-1', warehouseId: 'warehouse-1', enabled: true }),
    }));
  });

  it('fences DHD and every unverified adapter before submission', async () => {
    jest.spyOn(service as any, 'prepare').mockResolvedValue({ ...job, providerCode: 'DHD', shipmentId: 'shipment-1' });
    await expect(service.handoff(scope, 'order-1', 'account-1')).rejects.toThrow('not verified');
    expect(manager.createShipmentWithContext).not.toHaveBeenCalled();
  });

  it('claims once, submits normalized data, and returns a safe projection', async () => {
    const prepared = {
      shipmentId: 'shipment-1', courierAccountId: 'account-1', providerCode: 'MOCK',
      jobId: 'job-1', attempts: 0, maxAttempts: 3, shouldSubmit: true,
      providerRawStatus: null, request: { idempotencyKey: 'shipment-1' },
    };
    jest.spyOn(service as any, 'prepare').mockResolvedValue(prepared);
    jest.spyOn(service as any, 'withAccountContext').mockImplementation(async (_s: any, _a: any, _p: any, op: any) => op({ credentials: {} }));
    const persist = jest.spyOn(service as any, 'persistSuccessfulSubmission').mockResolvedValue(undefined);
    const apply = jest.spyOn(service as any, 'applyRawStatus').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'projection').mockResolvedValue({
      id: 'shipment-1', providerShipmentId: 'MOCK-REF-1', trackingNumber: 'MOCK-TRACK-1', state: 'WAITING_PICKUP',
    });

    const result = await service.handoff(scope, 'order-1', 'account-1');
    expect(manager.createShipmentWithContext).toHaveBeenCalledTimes(1);
    expect(persist).toHaveBeenCalledWith(scope, prepared, {
      providerShipmentId: 'MOCK-REF-1', trackingNumber: 'MOCK-TRACK-1', rawStatus: 'WAITING_PICKUP',
    });
    expect(apply).toHaveBeenCalledWith(scope, 'shipment-1', 'MOCK', 'WAITING_PICKUP');
    expect(result).not.toHaveProperty('credentials');
  });

  it('reuses a known successful result without duplicate provider submission', async () => {
    jest.spyOn(service as any, 'prepare').mockResolvedValue({
      shipmentId: 'shipment-1', providerCode: 'MOCK', shouldSubmit: false, providerRawStatus: 'WAITING_PICKUP',
    });
    jest.spyOn(service as any, 'applyRawStatus').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'projection').mockResolvedValue({ id: 'shipment-1', reused: true });
    await expect(service.handoff(scope, 'order-1', 'account-1')).resolves.toMatchObject({ reused: true });
    expect(manager.createShipmentWithContext).not.toHaveBeenCalled();
  });

  it('persists providerShipmentId separately from package tracking', async () => {
    await (service as any).persistSuccessfulSubmission(
      scope,
      { shipmentId: 'shipment-1', courierAccountId: 'account-1', jobId: 'job-1' },
      { providerShipmentId: 'PROVIDER-REF', trackingNumber: 'TRACKING-CODE', rawStatus: 'WAITING_PICKUP' },
    );
    expect(tx.shipment.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ providerShipmentId: 'PROVIDER-REF', providerRawStatus: 'WAITING_PICKUP' }),
    }));
    expect(tx.shipmentPackage.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { trackingNumber: 'TRACKING-CODE' },
    }));
  });

  it('decrypts credentials only around the adapter call and clears the context', async () => {
    let captured: Record<string, string> | undefined;
    await expect((service as any).withAccountContext(
      scope,
      'account-1',
      'MOCK',
      async (context: any) => {
        captured = context.credentials;
        expect(context.credentials.apiToken).toBe('secret');
        return 'ok';
      },
    )).resolves.toBe('ok');
    expect(encryption.decrypt).toHaveBeenCalledWith('encrypted');
    expect(captured?.apiToken).toBe('');
  });

  it('records a sanitized retry state and returns a generic provider failure', async () => {
    jest.spyOn(service as any, 'prepare').mockResolvedValue({
      shipmentId: 'shipment-1', courierAccountId: 'account-1', providerCode: 'MOCK',
      jobId: 'job-1', attempts: 0, maxAttempts: 3, shouldSubmit: true,
      request: { idempotencyKey: 'shipment-1' },
    });
    jest.spyOn(service as any, 'withAccountContext').mockRejectedValue(
      new Error('Authorization=secret-token phone=0550000000'),
    );
    await expect(service.handoff(scope, 'order-1', 'account-1')).rejects.toBeInstanceOf(BadGatewayException);
    expect(prisma.shipmentSyncJob.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: ShipmentSyncJobStatus.RETRYING,
        lastError: expect.not.stringContaining('secret-token'),
      }),
    }));
  });

  it('maps known status and retains unknown raw status without transition', async () => {
    prisma.shipment.findFirst.mockResolvedValue({ canonicalStatus: ShipmentStatus.CREATED });
    await (service as any).applyRawStatus(scope, 'shipment-1', 'MOCK', 'WAITING_PICKUP');
    expect(transitions.transitionShipment).toHaveBeenLastCalledWith(expect.objectContaining({
      to: ShipmentStatus.WAITING_PICKUP, providerRawStatus: 'WAITING_PICKUP',
    }));

    await (service as any).applyRawStatus(scope, 'shipment-1', 'MOCK', 'PRIVATE_STATE');
    expect(transitions.transitionShipment).toHaveBeenLastCalledWith(expect.objectContaining({
      to: ShipmentStatus.CREATED, providerRawStatus: 'PRIVATE_STATE',
    }));
  });

  it('synchronizes through the exact shipment account and canonical boundary', async () => {
    prisma.shipment.findFirst.mockResolvedValue({
      id: 'shipment-1', tenantId: 'tenant-1', providerId: 'provider-1',
      warehouseId: 'warehouse-1', warehouse,
      order: { storeId: 'store-1' },
      courierAccount: account,
      packages: [{ trackingNumber: 'MOCK-TRACK-1' }],
    });
    manager.getShipmentStatusWithContext.mockResolvedValue({ status: 'IN_TRANSIT' });
    jest.spyOn(service as any, 'withAccountContext').mockImplementation(async (_s: any, _a: any, _p: any, op: any) => op({ credentials: {} }));
    const apply = jest.spyOn(service as any, 'applyRawStatus').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'projection').mockResolvedValue({ id: 'shipment-1', state: 'IN_TRANSIT' });
    await expect(service.sync(scope, 'shipment-1')).resolves.toMatchObject({ state: 'IN_TRANSIT' });
    expect(manager.getShipmentStatusWithContext).toHaveBeenCalledWith(
      'MOCK', expect.any(Object), 'MOCK-TRACK-1',
    );
    expect(apply).toHaveBeenCalledWith(scope, 'shipment-1', 'MOCK', 'IN_TRANSIT');
  });

  it('rejects cross-store status synchronization before adapter access', async () => {
    prisma.shipment.findFirst.mockResolvedValue(null);
    await expect(service.sync(scope, 'shipment-foreign')).rejects.toBeInstanceOf(NotFoundException);
    expect(manager.getShipmentStatusWithContext).not.toHaveBeenCalled();
  });

  it('propagates canonical transition rejection without a direct status bypass', async () => {
    prisma.shipment.findFirst.mockResolvedValue({ canonicalStatus: ShipmentStatus.CREATED });
    transitions.transitionShipment.mockRejectedValue(new BadRequestException('Invalid shipment transition'));
    await expect((service as any).applyRawStatus(scope, 'shipment-1', 'MOCK', 'DELIVERED'))
      .rejects.toThrow('Invalid shipment transition');
    expect(prisma.shipment).not.toHaveProperty('update');
  });
});
