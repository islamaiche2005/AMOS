import { BadRequestException } from '@nestjs/common';
import { ShipmentSource, ShipmentStatus } from '@prisma/client';
import { ShipmentsService } from './shipments.service';

describe('ShipmentsService canonical status boundary', () => {
  let prisma: any;
  let manager: any;
  let audit: any;
  let emitter: any;
  let transitions: any;
  let service: ShipmentsService;

  const shipment = {
    id: 'shipment-1', tenantId: 'tenant-1', orderId: 'order-1',
    canonicalStatus: ShipmentStatus.WAITING_PICKUP,
    status: ShipmentStatus.WAITING_PICKUP,
    provider: { code: 'MOCK' },
    packages: [{ trackingNumber: 'TRACK-1' }],
    order: { storeId: 'store-1' },
  };

  beforeEach(() => {
    prisma = { shipment: { findUnique: jest.fn().mockResolvedValue(shipment) } };
    manager = { syncShipment: jest.fn() };
    audit = { logAction: jest.fn() };
    emitter = { emit: jest.fn() };
    transitions = { transitionShipment: jest.fn().mockResolvedValue(shipment) };
    service = new ShipmentsService(prisma, manager, audit, emitter, transitions);
  });

  it('rejects arbitrary manual canonical input before persistence', async () => {
    await expect(service.updateShipmentStatusManually(
      'tenant-1', 'user-1', 'shipment-1', 'HACKED' as ShipmentStatus,
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.shipment.findUnique).not.toHaveBeenCalled();
    expect(transitions.transitionShipment).not.toHaveBeenCalled();
  });

  it('routes a supported manual status through the validated transition service', async () => {
    transitions.transitionShipment.mockResolvedValue({ ...shipment, canonicalStatus: ShipmentStatus.PICKED_UP });
    await service.updateShipmentStatusManually(
      'tenant-1', 'user-1', 'shipment-1', ShipmentStatus.PICKED_UP,
    );
    expect(transitions.transitionShipment).toHaveBeenCalledWith({
      tenantId: 'tenant-1', storeId: 'store-1', actorId: 'user-1',
      shipmentId: 'shipment-1', to: ShipmentStatus.PICKED_UP,
      source: ShipmentSource.MANUAL,
      reason: 'Manual status update from Dashboard',
    });
  });

  it('does not repeat legacy audit or ephemeral events for an idempotent manual update', async () => {
    await service.updateShipmentStatusManually(
      'tenant-1', 'user-1', 'shipment-1', ShipmentStatus.WAITING_PICKUP,
    );
    expect(transitions.transitionShipment).toHaveBeenCalledTimes(1);
    expect(audit.logAction).not.toHaveBeenCalled();
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it('maps provider status and preserves its raw value at the canonical boundary', async () => {
    manager.syncShipment.mockResolvedValue('SHIPPED');
    await service.syncShipmentStatus('tenant-1', 'SYSTEM_WEBHOOK', 'shipment-1');
    expect(transitions.transitionShipment).toHaveBeenCalledWith(expect.objectContaining({
      to: ShipmentStatus.IN_TRANSIT,
      source: ShipmentSource.WEBHOOK,
      providerRawStatus: 'SHIPPED',
    }));
  });

  it('keeps unknown provider input raw without inventing a canonical state', async () => {
    manager.syncShipment.mockResolvedValue('PROVIDER_UNKNOWN_42');
    await service.syncShipmentStatus('tenant-1', 'SYSTEM_WEBHOOK', 'shipment-1');
    expect(transitions.transitionShipment).toHaveBeenCalledWith(expect.objectContaining({
      to: ShipmentStatus.WAITING_PICKUP,
      providerRawStatus: 'PROVIDER_UNKNOWN_42',
    }));
    expect(audit.logAction).not.toHaveBeenCalled();
  });

  it('propagates invalid provider-derived transitions without reporting success', async () => {
    manager.syncShipment.mockResolvedValue('DELIVERED');
    transitions.transitionShipment.mockRejectedValue(new BadRequestException('invalid transition'));
    await expect(
      service.syncShipmentStatus('tenant-1', 'SYSTEM_WEBHOOK', 'shipment-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(audit.logAction).not.toHaveBeenCalled();
    expect(emitter.emit).not.toHaveBeenCalled();
  });
});
