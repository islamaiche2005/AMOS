import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ShipmentSource, ShipmentStatus } from '@prisma/client';
import { ShipmentsService } from './shipments.service';

describe('ShipmentsService canonical status boundary', () => {
  let prisma: any;
  let audit: any;
  let emitter: any;
  let transitions: any;
  let service: ShipmentsService;

  const shipment = {
    id: 'shipment-1', tenantId: 'tenant-1', orderId: 'order-1',
    canonicalStatus: ShipmentStatus.WAITING_PICKUP,
    status: ShipmentStatus.WAITING_PICKUP,
    order: { id: 'order-1', storeId: 'store-1' },
  };

  beforeEach(() => {
    prisma = { shipment: { findFirst: jest.fn().mockResolvedValue(shipment) } };
    audit = { logAction: jest.fn() };
    emitter = { emit: jest.fn() };
    transitions = { transitionShipment: jest.fn().mockResolvedValue(shipment) };
    service = new ShipmentsService(prisma, audit, emitter, transitions);
  });

  it('fences the legacy tenant-only manual status method', async () => {
    await expect(service.updateShipmentStatusManually(
      'tenant-1', 'user-1', 'shipment-1', ShipmentStatus.PICKED_UP,
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.shipment.findFirst).not.toHaveBeenCalled();
    expect(transitions.transitionShipment).not.toHaveBeenCalled();
  });

  it('rejects arbitrary canonical input before persistence', async () => {
    await expect(service.updateShipmentStatusInStore(
      'tenant-1', 'store-1', 'user-1', 'shipment-1', 'HACKED' as ShipmentStatus,
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.shipment.findFirst).not.toHaveBeenCalled();
  });

  it('requires the shipment and its order to match the exact Store', async () => {
    prisma.shipment.findFirst.mockResolvedValue(null);
    await expect(service.updateShipmentStatusInStore(
      'tenant-1', 'store-2', 'user-1', 'shipment-1', ShipmentStatus.PICKED_UP,
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shipment.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'shipment-1',
        tenantId: 'tenant-1',
        order: { tenantId: 'tenant-1', storeId: 'store-2', deletedAt: null },
      },
      include: { order: { select: { id: true, storeId: true } } },
    });
    expect(transitions.transitionShipment).not.toHaveBeenCalled();
  });

  it('routes a supported status through the exact Store transition boundary', async () => {
    transitions.transitionShipment.mockResolvedValue({
      ...shipment,
      canonicalStatus: ShipmentStatus.PICKED_UP,
    });
    await service.updateShipmentStatusInStore(
      'tenant-1', 'store-1', 'user-1', 'shipment-1', ShipmentStatus.PICKED_UP,
    );
    expect(transitions.transitionShipment).toHaveBeenCalledWith({
      tenantId: 'tenant-1', storeId: 'store-1', actorId: 'user-1',
      shipmentId: 'shipment-1', to: ShipmentStatus.PICKED_UP,
      source: ShipmentSource.MANUAL,
      reason: 'Manual status update from Dashboard',
    });
  });

  it('does not repeat audit or events for an idempotent manual update', async () => {
    await service.updateShipmentStatusInStore(
      'tenant-1', 'store-1', 'user-1', 'shipment-1', ShipmentStatus.WAITING_PICKUP,
    );
    expect(transitions.transitionShipment).toHaveBeenCalledTimes(1);
    expect(audit.logAction).not.toHaveBeenCalled();
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it('fences legacy provider sync that lacks exact account context', async () => {
    await expect(service.syncShipmentStatus(
      'tenant-1', 'SYSTEM_WEBHOOK', 'shipment-1',
    )).rejects.toThrow('exact courier account');
    expect(prisma.shipment.findFirst).not.toHaveBeenCalled();
  });
});
