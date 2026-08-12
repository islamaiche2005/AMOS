import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { WebhookService } from './webhook.service';

describe('Shipping WebhookService security', () => {
  function harness(validSignature = false) {
    const account = {
      id: 'account-1', tenantId: 'tenant-1', providerId: 'provider-db-1', enabled: true,
      apiCredentials: JSON.stringify({ apiKey: 'key' }), provider: { id: 'provider-db-1', code: 'MAYSTRO' },
    };
    const prisma: any = {
      courierAccount: { findFirst: jest.fn().mockResolvedValue(account) },
      webhookDeliveryLog: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
      shipment: { findFirst: jest.fn().mockResolvedValue({ id: 'shipment-1', tenantId: 'tenant-1' }) },
    };
    const provider: any = { verifyWebhookSignature: jest.fn().mockResolvedValue(validSignature) };
    const registry: any = { getProvider: jest.fn().mockReturnValue(provider) };
    const shipments: any = { syncShipmentStatus: jest.fn().mockResolvedValue(undefined) };
    const encryption: any = { decrypt: jest.fn((value: string) => value) };
    return { service: new WebhookService(prisma, registry, shipments, encryption), prisma, provider, shipments };
  }

  it('fails closed when the exact account or signature cannot be resolved', async () => {
    const h = harness();
    await expect(h.service.processWebhook('MAYSTRO', '', {}, 'sig')).rejects.toBeInstanceOf(BadRequestException);
    h.prisma.courierAccount.findFirst.mockResolvedValue(null);
    await expect(h.service.processWebhook('MAYSTRO', 'unknown', {}, 'sig')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects invalid signatures and never persists the signature value', async () => {
    const h = harness(false);
    await expect(h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1' }, 'untrusted')).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.webhookDeliveryLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ signature: null, processed: false }) }));
  });

  it('resolves an exact account and tenant-scopes shipment lookup', async () => {
    const h = harness(true);
    await expect(h.service.processWebhook('MAYSTRO', 'account-1', { id: 'event-1', tracking_number: 'TRACK-1' }, 'valid')).resolves.toEqual({ processed: true, idempotent: false });
    expect(h.prisma.courierAccount.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'account-1', provider: { code: 'MAYSTRO' } }) }));
    expect(h.prisma.shipment.findFirst).toHaveBeenCalledWith({ where: { tenantId: 'tenant-1', packages: { some: { trackingNumber: 'TRACK-1' } } } });
  });
});
