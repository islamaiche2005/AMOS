import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ShippingManager } from './shipping.manager';
import { CreateShipmentPayload } from './interfaces/shipping-provider.interface';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class ShipmentsService {
  private readonly logger = new Logger(ShipmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly manager: ShippingManager,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async createShipmentForOrder(tenantId: string, userId: string, orderId: string, requestedProviderId?: string) {
    // 1. Fetch Order details
    const order = await this.prisma.order.findUnique({
      where: { id: orderId, tenantId },
      include: {
        address: true,
        items: true,
      }
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    if (!order.address) {
      throw new BadRequestException('Order does not have a shipping address');
    }

    // Check if order already has an active shipment
    const existingShipment = await this.prisma.shipment.findFirst({
      where: { orderId, tenantId, status: { not: 'CANCELLED' } }
    });

    if (existingShipment) {
      throw new BadRequestException('Order already has an active shipment');
    }

    // 2. Prepare Payload for Provider
    const payload: CreateShipmentPayload = {
      orderId: order.id,
      recipientName: order.address.customerName,
      phone: order.address.customerPhone,
      address: order.address.address,
      wilaya: order.address.wilayaId,
      commune: order.address.communeId || '',
      isCod: Number(order.total) > 0, // Simplified assumption
      codAmount: Number(order.total),
      packages: [
        { weight: 1 } // Simplified default package
      ]
    };

    // 3. Dispatch to Provider via Manager
    const { providerId, trackingInfo } = await this.manager.createShipment(tenantId, requestedProviderId, payload);

    // 4. Save to Prisma
    // Fetch a warehouse for the shipment
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { tenantId }
    });

    if (!warehouse) {
      throw new BadRequestException('No warehouse configured for this tenant');
    }

    // Ensure the ShipmentProvider exists in DB
    const dbProvider = await this.prisma.shipmentProvider.upsert({
      where: { code: providerId },
      update: {},
      create: {
        code: providerId,
        name: providerId,
        country: 'DZ',
      }
    });

    const shipment = await this.prisma.shipment.create({
      data: {
        tenantId,
        orderId,
        warehouseId: warehouse.id,
        providerId: dbProvider.id,
        status: 'WAITING_PICKUP',
        packages: {
          create: {
            packageNumber: 1,
            trackingNumber: trackingInfo.trackingNumber,
            labelUrl: trackingInfo.labelUrl,
          }
        },
        history: {
          create: {
            status: 'DRAFT',
            source: 'SYSTEM',
            reason: 'Shipment created and dispatched to provider'
          }
        }
      },
      include: { packages: true, history: true }
    });
    
    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Shipping',
      action: 'shipping.dispatch',
      entityType: 'Shipment',
      entityId: shipment.id,
      after: shipment,
    });

    return shipment;
  }

  async syncShipmentStatus(tenantId: string, userId: string, shipmentId: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId, tenantId },
      include: { provider: true, packages: true }
    });

    if (!shipment) throw new NotFoundException('Shipment not found');
    if (!shipment.provider) throw new BadRequestException('Shipment has no provider linked');

    const mainPackage = shipment.packages[0];
    if (!mainPackage?.trackingNumber) throw new BadRequestException('No tracking number found');

    const latestStatus = await this.manager.syncShipment(tenantId, shipment.provider.code, mainPackage.trackingNumber);

    // If status changed, map and update
    // Note: MOCK provider returns "PENDING" or "SHIPPED". We can map this to our internal ShipmentStatus enum.
    // For simplicity, if SHIPPED, map to IN_TRANSIT
    let internalStatus: any = shipment.status;
    if (latestStatus === 'SHIPPED') internalStatus = 'IN_TRANSIT';
    if (latestStatus === 'CANCELLED') internalStatus = 'CANCELLED';

    if (internalStatus !== shipment.status) {
      await this.prisma.shipment.update({
        where: { id: shipment.id },
        data: {
          status: internalStatus,
          history: {
            create: {
              status: internalStatus,
              source: 'WEBHOOK', // Or Sync
              reason: `Status synced from ${shipment.provider.code}`
            }
          }
        }
      });

      this.auditService.logAction({
        tenantId,
        userId,
        module: 'Shipping',
        action: 'shipping.sync',
        entityType: 'Shipment',
        entityId: shipment.id,
        metadata: { fromStatus: shipment.status, toStatus: internalStatus },
      });

      // Phase 20: Event-Driven Finance Integration
      if (internalStatus === 'DELIVERED') {
        this.eventEmitter.emit('shipment.delivered', { shipmentId: shipment.id, tenantId, orderId: shipment.orderId });
      } else if (internalStatus === 'RETURNED') {
        this.eventEmitter.emit('shipment.returned', { shipmentId: shipment.id, tenantId, orderId: shipment.orderId });
      } else if (internalStatus === 'CANCELLED') {
        this.eventEmitter.emit('shipment.cancelled', { shipmentId: shipment.id, tenantId, orderId: shipment.orderId });
      } else if (internalStatus === 'DELIVERY_FAILED') {
        this.eventEmitter.emit('shipment.failed', { shipmentId: shipment.id, tenantId, orderId: shipment.orderId });
      }
    }

    return { status: internalStatus };
  }
}
