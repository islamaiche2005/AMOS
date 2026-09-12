import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { WebhookService } from './webhook.service';

describe('Shipping WebhookService security', () => {
  function harness(validSignature = false) {
    const account = {
      id: 'account-1', tenantId: 'tenant-1', providerId: 'provider-db-1', enabled: true,
      apiCredentials: 'v1:encrypted-courier-credentials', provider: { id: 'provider-db-1', code: 'MAYSTRO' },
      warehouseId: 'warehouse-1',
      warehouse: { id: 'warehouse-1', tenantId: 'tenant-1', storeId: 'store-1' },
    };
    const prisma: any = {
      courierAccount: { findFirst: jest.fn().mockResolvedValue(account) },
      webhookDeliveryLog: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
      shipment: { findFirst: jest.fn().mockResolvedValue({ id: 'shipment-1', tenantId: 'tenant-1' }) },
    };
    const provider: any = { verifyWebhookSignature: jest.fn().mockResolvedValue(validSignature) };
    const registry: any = {
      assertCapability: jest.fn(),
      getProvider: jest.fn().mockReturnValue(provider),
    };
    const handoff: any = { sync: jest.fn().mockResolvedValue(undefined) };
    const encryption: any = { decrypt: jest.fn(() => JSON.stringify({ apiKey: 'key' })) };
    return { service: new WebhookService(prisma, registry, handoff, encryption), prisma, provider, handoff, encryption };
  }

  it('fails closed when the exact account or signature cannot be resolved', async () => {
    const h = harness();
    await expect(h.service.processWebhook('MAYSTRO', '', {}, 'sig')).rejects.toBeInstanceOf(BadRequestException);
    h.prisma.courierAccount.findFirst.mockResolvedValue(null);
    await expect(h.service.processWebhook('MAYSTRO', 'unknown', {}, 'sig')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('decrypts courier credentials only at provider-use and fails closed for malformed encrypted storage', async () => {
    const h = harness(true);
    await h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1' }, 'valid');
    expect(h.encryption.decrypt).toHaveBeenCalledWith('v1:encrypted-courier-credentials');
    expect(JSON.stringify(h.prisma.webhookDeliveryLog.create.mock.calls)).not.toContain('key');

    const malformed = harness(true);
    malformed.encryption.decrypt.mockImplementation(() => { throw new Error('Decryption failed'); });
    await expect(
      malformed.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1' }, 'valid'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(malformed.provider.verifyWebhookSignature).not.toHaveBeenCalled();
  });

  it('fails closed before provider code when WEBHOOKS is not a verified capability', async () => {
    const h = harness(true);
    const registry = (h.service as any).registry;
    registry.assertCapability.mockImplementation(() => {
      throw new BadRequestException('OPERATION_NOT_SUPPORTED');
    });
    await expect(h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1' }, 'valid'))
      .rejects.toThrow('OPERATION_NOT_SUPPORTED');
    expect(h.provider.verifyWebhookSignature).not.toHaveBeenCalled();
  });

  it('persists only an allowlisted webhook log shape without customer PII or credentials', async () => {
    const h = harness(true);
    await h.service.processWebhook('MAYSTRO', 'account-1', {
      id: 'event-1', status: 'delivered', tracking_number: 'TRACK-1',
      customer: { name: 'Sensitive Name', phone: '0555000000', address: 'Sensitive Street' },
      authorization: 'Bearer sensitive-token',
    }, 'valid');
    const persisted = h.prisma.webhookDeliveryLog.create.mock.calls.at(-1)[0].data.payload;
    expect(persisted).toEqual({ externalEventId: 'event-1', eventType: 'delivered' });
    expect(JSON.stringify(persisted)).not.toContain('TRACK-1');
    expect(JSON.stringify(persisted)).not.toContain('Sensitive Name');
    expect(JSON.stringify(persisted)).not.toContain('0555000000');
    expect(JSON.stringify(persisted)).not.toContain('Sensitive Street');
    expect(JSON.stringify(persisted)).not.toContain('sensitive-token');
  });

  it('rejects untrusted webhook identifiers from persisted indexed fields', async () => {
    const h = harness(true);
    await h.service.processWebhook('MAYSTRO', 'account-1', {
      id: 'phone=0555000000 customer_name=Sensitive Name',
      status: 'address=Sensitive Street',
    }, 'valid');
    const data = h.prisma.webhookDeliveryLog.create.mock.calls.at(-1)[0].data;
    expect(data.externalEventId).toBeNull();
    expect(data.eventType).toBe('unknown');
    expect(JSON.stringify(data.payload)).not.toContain('0555000000');
    expect(JSON.stringify(data.payload)).not.toContain('Sensitive');
  });

  it('rejects invalid signatures and never persists the signature value', async () => {
    const h = harness(false);
    await expect(h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1' }, 'untrusted')).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.webhookDeliveryLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ signature: null, processed: false }) }));
  });

  it('resolves exact account, warehouse, Store, provider, and shipment scope', async () => {
    const h = harness(true);
    await expect(h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1', tracking_number: 'TRACK-1' }, 'valid')).resolves.toEqual({ processed: true, idempotent: false });
    expect(h.prisma.courierAccount.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'account-1', provider: { code: 'MAYSTRO' } }) }));
    expect(h.prisma.shipment.findFirst).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-1',
        courierAccountId: 'account-1',
        providerId: 'provider-db-1',
        warehouseId: 'warehouse-1',
        order: { tenantId: 'tenant-1', storeId: 'store-1', deletedAt: null },
        packages: { some: { trackingNumber: 'TRACK-1' } },
      },
    });
    expect(h.handoff.sync).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', storeId: 'store-1', actorId: 'SYSTEM_WEBHOOK' },
      'shipment-1',
    );
  });
});
