import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FulfillmentStatus,
  InventoryReferenceType,
  InventoryStatus,
  MovementType,
  Prisma,
  ReservationStatus,
  TransferStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AdjustmentReason } from './domain/enums/adjustment-reason.enum';
import {
  AdjustInventoryDto,
  InventoryMovementQueryDto,
  InventoryOperationsQueryDto,
  ReceiveInventoryDto,
  TransferInventoryOperationDto,
  WarehouseOperationsQueryDto,
} from './dto/inventory-operations.dto';

export interface InventoryOperationsScope {
  tenantId: string;
  storeId: string;
  userId?: string;
  membershipId?: string;
}

export interface ReturnedInventoryLine {
  returnItemId: string;
  productVariantId: string;
  quantity: number;
  disposition?: 'RESTOCK' | 'DAMAGED';
}

const ACTIVE_FULFILLMENT_STATES: FulfillmentStatus[] = [
  FulfillmentStatus.PICKING,
  FulfillmentStatus.PACKED,
  FulfillmentStatus.READY,
];

const inventoryProjection = {
  id: true,
  tenantId: true,
  warehouseId: true,
  productVariantId: true,
  onHand: true,
  reserved: true,
  available: true,
  incoming: true,
  allocated: true,
  damaged: true,
  returned: true,
  transit: true,
  minStockLevel: true,
  reorderPoint: true,
  maxStockLevel: true,
  status: true,
  version: true,
  lastMovementAt: true,
  updatedAt: true,
  warehouse: {
    select: {
      id: true,
      name: true,
      code: true,
      isActive: true,
      operationalStatus: true,
      storeId: true,
    },
  },
  productVariant: {
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      product: { select: { id: true, name: true, storeId: true } },
    },
  },
} satisfies Prisma.InventorySelect;

@Injectable()
export class InventoryOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(scope: InventoryOperationsScope, query: InventoryOperationsQueryDto) {
    await this.assertStore(this.prisma, scope);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.InventoryWhereInput = {
      tenantId: scope.tenantId,
      warehouse: {
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        deletedAt: null,
      },
      productVariant: {
        tenantId: scope.tenantId,
        product: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          deletedAt: null,
        },
      },
      ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
      ...(query.status ? { status: query.status as InventoryStatus } : {}),
      ...(query.lowStock === true
        ? { status: { in: [InventoryStatus.LOW_STOCK, InventoryStatus.OUT_OF_STOCK] } }
        : query.lowStock === false
          ? { status: InventoryStatus.HEALTHY }
          : {}),
      ...(search
        ? {
            OR: [
              { productVariant: { sku: { contains: search, mode: 'insensitive' } } },
              { productVariant: { name: { contains: search, mode: 'insensitive' } } },
              { productVariant: { product: { name: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };

    if (query.warehouseId) {
      await this.assertWarehouse(this.prisma, scope, query.warehouseId);
    }

    const [records, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        select: inventoryProjection,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      }),
      this.prisma.inventory.count({ where }),
    ]);
    const activity = await this.loadOperationalEvidence(scope, records.map((item) => item.id));

    return {
      items: records.map((record) => this.projectInventory(record, activity.get(record.id))),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async detail(scope: InventoryOperationsScope, inventoryId: string) {
    await this.assertStore(this.prisma, scope);
    const inventory = await this.findScopedInventory(this.prisma, scope, inventoryId);
    if (!inventory) throw new NotFoundException('Inventory record not found in store scope');

    const now = new Date();
    const [activity, reservations, activeReservationCount] = await Promise.all([
      this.loadOperationalEvidence(scope, [inventory.id]),
      this.prisma.inventoryReservation.findMany({
        where: {
          tenantId: scope.tenantId,
          inventoryId: inventory.id,
          status: ReservationStatus.CREATED,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: {
          id: true,
          quantity: true,
          referenceType: true,
          referenceId: true,
          status: true,
          expiresAt: true,
          createdAt: true,
        },
        take: 25,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.inventoryReservation.count({
        where: {
          tenantId: scope.tenantId,
          inventoryId: inventory.id,
          status: ReservationStatus.CREATED,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      }),
    ]);

    return {
      ...this.projectInventory(inventory, activity.get(inventory.id)),
      reservations: {
        activeCount: activeReservationCount,
        items: reservations,
        truncated: activeReservationCount > reservations.length,
      },
    };
  }

  async movementHistory(
    scope: InventoryOperationsScope,
    inventoryId: string,
    query: InventoryMovementQueryDto,
  ) {
    const inventory = await this.findScopedInventory(this.prisma, scope, inventoryId);
    if (!inventory) throw new NotFoundException('Inventory record not found in store scope');
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = {
      tenantId: scope.tenantId,
      inventoryId,
      warehouseId: inventory.warehouseId,
    };
    const [movements, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        select: {
          id: true,
          type: true,
          quantity: true,
          quantityBefore: true,
          quantityAfter: true,
          reason: true,
          referenceType: true,
          referenceId: true,
          notes: true,
          timestamp: true,
          actor: {
            select: { user: { select: { firstName: true, lastName: true } } },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ timestamp: 'desc' }, { id: 'asc' }],
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);
    return {
      items: movements.map(({ actor, ...movement }) => ({
        ...movement,
        actorName: actor?.user
          ? `${actor.user.firstName ?? ''} ${actor.user.lastName ?? ''}`.trim() || null
          : null,
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async listWarehouses(scope: InventoryOperationsScope, query: WarehouseOperationsQueryDto) {
    await this.assertStore(this.prisma, scope);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const search = query.search?.trim();
    const where: Prisma.WarehouseWhereInput = {
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      deletedAt: null,
      ...(query.active === undefined ? {} : { isActive: query.active }),
      ...(search
        ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { code: { contains: search, mode: 'insensitive' } }] }
        : {}),
    };
    const [warehouses, total] = await Promise.all([
      this.prisma.warehouse.findMany({
        where,
        select: {
          id: true,
          name: true,
          code: true,
          type: true,
          operationalStatus: true,
          isActive: true,
          isDefault: true,
          updatedAt: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.warehouse.count({ where }),
    ]);
    const ids = warehouses.map((warehouse) => warehouse.id);
    const [totals, lowStock] = ids.length
      ? await Promise.all([
          this.prisma.inventory.groupBy({
            by: ['warehouseId'],
            where: { tenantId: scope.tenantId, warehouseId: { in: ids } },
            _count: { _all: true },
            _sum: { onHand: true, reserved: true, available: true, damaged: true, returned: true },
          }),
          this.prisma.inventory.groupBy({
            by: ['warehouseId'],
            where: {
              tenantId: scope.tenantId,
              warehouseId: { in: ids },
              status: { in: [InventoryStatus.LOW_STOCK, InventoryStatus.OUT_OF_STOCK] },
            },
            _count: { _all: true },
          }),
        ])
      : [[], []];
    const totalsByWarehouse = new Map(totals.map((row) => [row.warehouseId, row]));
    const lowByWarehouse = new Map(lowStock.map((row) => [row.warehouseId, row._count._all]));
    return {
      items: warehouses.map((warehouse) => {
        const aggregate = totalsByWarehouse.get(warehouse.id);
        return {
          ...warehouse,
          totals: {
            inventoryItems: aggregate?._count._all ?? 0,
            onHand: aggregate?._sum.onHand ?? 0,
            reserved: aggregate?._sum.reserved ?? 0,
            available: aggregate?._sum.available ?? 0,
            damaged: aggregate?._sum.damaged ?? 0,
            returnedInspectionPending: aggregate?._sum.returned ?? 0,
            lowStockItems: lowByWarehouse.get(warehouse.id) ?? 0,
          },
        };
      }),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async warehouseDetail(scope: InventoryOperationsScope, warehouseId: string) {
    const warehouse = await this.assertWarehouse(this.prisma, scope, warehouseId, false);
    const [aggregate, lowStockItems] = await Promise.all([
      this.prisma.inventory.aggregate({
        where: { tenantId: scope.tenantId, warehouseId: warehouse.id },
        _count: { _all: true },
        _sum: { onHand: true, reserved: true, available: true, damaged: true, returned: true },
      }),
      this.prisma.inventory.count({
        where: {
          tenantId: scope.tenantId,
          warehouseId: warehouse.id,
          status: { in: [InventoryStatus.LOW_STOCK, InventoryStatus.OUT_OF_STOCK] },
        },
      }),
    ]);
    return {
      ...warehouse,
      totals: {
        inventoryItems: aggregate._count._all,
        onHand: aggregate._sum.onHand ?? 0,
        reserved: aggregate._sum.reserved ?? 0,
        available: aggregate._sum.available ?? 0,
        damaged: aggregate._sum.damaged ?? 0,
        returnedInspectionPending: aggregate._sum.returned ?? 0,
        lowStockItems,
      },
    };
  }

  async receive(scope: InventoryOperationsScope, dto: ReceiveInventoryDto) {
    if (!Number.isSafeInteger(dto.quantity) || dto.quantity <= 0) {
      throw new BadRequestException('Receipt quantity must be a positive integer');
    }
    const result = await this.serializable(async (tx) => {
      await this.assertStore(tx, scope);
      await this.assertWarehouse(tx, scope, dto.warehouseId);
      await this.assertVariant(tx, scope, dto.productVariantId);
      let inventory = await tx.inventory.findUnique({
        where: {
          warehouseId_productVariantId: {
            warehouseId: dto.warehouseId,
            productVariantId: dto.productVariantId,
          },
        },
      });
      if (!inventory) {
        inventory = await tx.inventory.create({
          data: {
            tenantId: scope.tenantId,
            warehouseId: dto.warehouseId,
            productVariantId: dto.productVariantId,
          },
        });
      }
      this.assertInventoryOwnership(scope, inventory, dto.warehouseId, dto.productVariantId);
      this.assertCanonicalBalance(inventory);
      const now = new Date();
      const afterOnHand = inventory.onHand + dto.quantity;
      const afterAvailable = inventory.available + dto.quantity;
      await this.updateInventory(tx, inventory, {
        onHand: afterOnHand,
        available: afterAvailable,
        status: this.statusFor(afterAvailable, inventory),
        lastMovementAt: now,
      });
      const movementId = randomUUID();
      await tx.inventoryMovement.create({
        data: {
          id: movementId,
          tenantId: scope.tenantId,
          sequenceNumber: await this.nextSequence(tx, inventory.id),
          warehouseId: inventory.warehouseId,
          inventoryId: inventory.id,
          variantId: inventory.productVariantId,
          type: MovementType.PURCHASE,
          quantity: dto.quantity,
          quantityBefore: inventory.onHand,
          quantityAfter: afterOnHand,
          reason: 'Stock receipt',
          referenceType: InventoryReferenceType.PURCHASE,
          referenceId: dto.reference?.trim() || movementId,
          notes: dto.note?.trim() || null,
          actorId: scope.membershipId ?? null,
          timestamp: now,
        },
      });
      return { inventoryId: inventory.id, movementId, before: inventory.onHand, after: afterOnHand };
    });
    await this.auditChange(scope, 'inventory.receive', result.inventoryId, {
      warehouseId: dto.warehouseId,
      productVariantId: dto.productVariantId,
      quantityDelta: dto.quantity,
      reference: dto.reference,
      movementId: result.movementId,
    });
    return { ...result, inventory: await this.detail(scope, result.inventoryId) };
  }

  async adjust(scope: InventoryOperationsScope, inventoryId: string, dto: AdjustInventoryDto) {
    this.assertAdjustmentInput(dto);
    const result = await this.serializable(async (tx) => {
      await this.assertStore(tx, scope);
      const inventory = await this.findScopedInventory(tx, scope, inventoryId);
      if (!inventory) throw new NotFoundException('Inventory record not found in store scope');
      this.assertCanonicalBalance(inventory);
      const afterOnHand = inventory.onHand + dto.quantityChange;
      const afterAvailable = afterOnHand - inventory.reserved - inventory.allocated;
      if (afterOnHand < 0 || afterAvailable < 0) {
        throw new BadRequestException('Adjustment would violate physical stock or active reservations');
      }
      const now = new Date();
      const adjustmentId = randomUUID();
      await this.updateInventory(tx, inventory, {
        onHand: afterOnHand,
        available: afterAvailable,
        status: this.statusFor(afterAvailable, inventory),
        lastMovementAt: now,
        ...(dto.reason === AdjustmentReason.CYCLE_COUNT ? { lastCountAt: now } : {}),
      });
      await tx.inventoryAdjustment.create({
        data: {
          id: adjustmentId,
          tenantId: scope.tenantId,
          inventoryId,
          reason: dto.reason,
          quantityChange: dto.quantityChange,
          note: dto.note?.trim() || null,
          createdByMembershipId: scope.membershipId ?? null,
        },
      });
      const movementId = randomUUID();
      await tx.inventoryMovement.create({
        data: {
          id: movementId,
          tenantId: scope.tenantId,
          sequenceNumber: await this.nextSequence(tx, inventory.id),
          warehouseId: inventory.warehouseId,
          inventoryId,
          variantId: inventory.productVariantId,
          type: dto.reason === AdjustmentReason.CYCLE_COUNT ? MovementType.CYCLE_COUNT : MovementType.ADJUSTMENT,
          quantity: dto.quantityChange,
          quantityBefore: inventory.onHand,
          quantityAfter: afterOnHand,
          reason: dto.reason,
          referenceType: InventoryReferenceType.ADJUSTMENT,
          referenceId: adjustmentId,
          notes: dto.note?.trim() || null,
          actorId: scope.membershipId ?? null,
          timestamp: now,
        },
      });
      return { inventoryId, adjustmentId, movementId, before: inventory.onHand, after: afterOnHand };
    });
    await this.auditChange(scope, 'inventory.adjust', inventoryId, {
      quantityDelta: dto.quantityChange,
      reason: dto.reason,
      adjustmentId: result.adjustmentId,
      movementId: result.movementId,
    });
    return { ...result, inventory: await this.detail(scope, inventoryId) };
  }

  async transfer(scope: InventoryOperationsScope, dto: TransferInventoryOperationDto) {
    if (!Number.isSafeInteger(dto.quantity) || dto.quantity <= 0) {
      throw new BadRequestException('Transfer quantity must be a positive integer');
    }
    if (dto.sourceWarehouseId === dto.destinationWarehouseId) {
      throw new BadRequestException('Source and destination warehouses must differ');
    }
    const result = await this.serializable(async (tx) => {
      await this.assertStore(tx, scope);
      await Promise.all([
        this.assertWarehouse(tx, scope, dto.sourceWarehouseId),
        this.assertWarehouse(tx, scope, dto.destinationWarehouseId),
        this.assertVariant(tx, scope, dto.productVariantId),
      ]);
      const source = await tx.inventory.findUnique({
        where: {
          warehouseId_productVariantId: {
            warehouseId: dto.sourceWarehouseId,
            productVariantId: dto.productVariantId,
          },
        },
      });
      if (!source) throw new BadRequestException('Source inventory does not exist');
      this.assertInventoryOwnership(scope, source, dto.sourceWarehouseId, dto.productVariantId);
      this.assertCanonicalBalance(source);
      if (source.available < dto.quantity) {
        throw new BadRequestException('Transfer quantity exceeds safely available stock');
      }
      let destination = await tx.inventory.findUnique({
        where: {
          warehouseId_productVariantId: {
            warehouseId: dto.destinationWarehouseId,
            productVariantId: dto.productVariantId,
          },
        },
      });
      if (!destination) {
        destination = await tx.inventory.create({
          data: {
            tenantId: scope.tenantId,
            warehouseId: dto.destinationWarehouseId,
            productVariantId: dto.productVariantId,
          },
        });
      }
      this.assertInventoryOwnership(scope, destination, dto.destinationWarehouseId, dto.productVariantId);
      this.assertCanonicalBalance(destination);

      const now = new Date();
      const transferId = randomUUID();
      await tx.inventoryTransfer.create({
        data: {
          id: transferId,
          tenantId: scope.tenantId,
          sourceWarehouseId: dto.sourceWarehouseId,
          destinationWarehouseId: dto.destinationWarehouseId,
          variantId: dto.productVariantId,
          quantity: dto.quantity,
          status: TransferStatus.COMPLETED,
          reference: dto.reference?.trim() || null,
          createdBy: scope.membershipId ?? null,
          approvedBy: scope.membershipId ?? null,
          approvedAt: now,
          receivedBy: scope.membershipId ?? null,
          receivedAt: now,
          completedBy: scope.membershipId ?? null,
          completedAt: now,
        },
      });

      const sourceAfter = source.onHand - dto.quantity;
      const sourceAvailableAfter = source.available - dto.quantity;
      const destinationAfter = destination.onHand + dto.quantity;
      const destinationAvailableAfter = destination.available + dto.quantity;
      const orderedUpdates = [
        {
          inventory: source,
          data: {
            onHand: sourceAfter,
            available: sourceAvailableAfter,
            status: this.statusFor(sourceAvailableAfter, source),
            lastMovementAt: now,
          },
        },
        {
          inventory: destination,
          data: {
            onHand: destinationAfter,
            available: destinationAvailableAfter,
            status: this.statusFor(destinationAvailableAfter, destination),
            lastMovementAt: now,
          },
        },
      ].sort((left, right) => left.inventory.id.localeCompare(right.inventory.id));
      for (const update of orderedUpdates) {
        await this.updateInventory(tx, update.inventory, update.data);
      }
      const [sourceSequence, destinationSequence] = await Promise.all([
        this.nextSequence(tx, source.id),
        this.nextSequence(tx, destination.id),
      ]);
      await tx.inventoryMovement.createMany({
        data: [
          {
            id: randomUUID(),
            tenantId: scope.tenantId,
            sequenceNumber: sourceSequence,
            warehouseId: source.warehouseId,
            inventoryId: source.id,
            variantId: source.productVariantId,
            type: MovementType.TRANSFER_OUT,
            quantity: -dto.quantity,
            quantityBefore: source.onHand,
            quantityAfter: sourceAfter,
            reason: 'Same-store warehouse transfer',
            referenceType: InventoryReferenceType.TRANSFER,
            referenceId: transferId,
            notes: dto.note?.trim() || null,
            actorId: scope.membershipId ?? null,
            timestamp: now,
          },
          {
            id: randomUUID(),
            tenantId: scope.tenantId,
            sequenceNumber: destinationSequence,
            warehouseId: destination.warehouseId,
            inventoryId: destination.id,
            variantId: destination.productVariantId,
            type: MovementType.TRANSFER_IN,
            quantity: dto.quantity,
            quantityBefore: destination.onHand,
            quantityAfter: destinationAfter,
            reason: 'Same-store warehouse transfer',
            referenceType: InventoryReferenceType.TRANSFER,
            referenceId: transferId,
            notes: dto.note?.trim() || null,
            actorId: scope.membershipId ?? null,
            timestamp: now,
          },
        ],
      });
      return {
        transferId,
        sourceInventoryId: source.id,
        destinationInventoryId: destination.id,
        quantity: dto.quantity,
        status: TransferStatus.COMPLETED,
      };
    });
    await this.auditChange(scope, 'inventory.transfer', result.transferId, {
      sourceWarehouseId: dto.sourceWarehouseId,
      destinationWarehouseId: dto.destinationWarehouseId,
      productVariantId: dto.productVariantId,
      quantityDelta: dto.quantity,
      sourceInventoryId: result.sourceInventoryId,
      destinationInventoryId: result.destinationInventoryId,
    });
    return result;
  }

  async stageReturnReceipt(
    tx: Prisma.TransactionClient,
    scope: InventoryOperationsScope,
    warehouseId: string,
    returnId: string,
    lines: ReturnedInventoryLine[],
  ) {
    await this.assertStore(tx, scope);
    await this.assertWarehouse(tx, scope, warehouseId);
    const grouped = this.groupReturnedLines(lines);
    const movements: Array<{ inventoryId: string; movementId: string; quantity: number }> = [];

    for (const group of grouped) {
      await this.assertVariant(tx, scope, group.productVariantId);
      const inventory = await this.findOrCreateReturnInventory(
        tx,
        scope,
        warehouseId,
        group.productVariantId,
      );
      this.assertCanonicalBalance(inventory);
      const now = new Date();
      const returnedAfter = inventory.returned + group.quantity;
      await this.updateInventory(tx, inventory, {
        returned: returnedAfter,
        lastMovementAt: now,
      });
      const movementId = randomUUID();
      await tx.inventoryMovement.create({
        data: {
          id: movementId,
          tenantId: scope.tenantId,
          sequenceNumber: await this.nextSequence(tx, inventory.id),
          warehouseId,
          inventoryId: inventory.id,
          variantId: group.productVariantId,
          type: MovementType.RETURN,
          quantity: group.quantity,
          quantityBefore: inventory.returned,
          quantityAfter: returnedAfter,
          reason: 'Return received pending inspection',
          referenceType: InventoryReferenceType.RETURN,
          referenceId: returnId,
          actorId: scope.membershipId ?? null,
          timestamp: now,
          metadata: {
            stockBucket: 'RETURNED_INSPECTION',
            returnItemIds: group.returnItemIds,
            onHandBefore: inventory.onHand,
            onHandAfter: inventory.onHand,
            availableBefore: inventory.available,
            availableAfter: inventory.available,
          },
        },
      });
      movements.push({ inventoryId: inventory.id, movementId, quantity: group.quantity });
    }
    return movements;
  }

  async stageReturnInspection(
    tx: Prisma.TransactionClient,
    scope: InventoryOperationsScope,
    warehouseId: string,
    returnId: string,
    lines: ReturnedInventoryLine[],
  ) {
    await this.assertStore(tx, scope);
    await this.assertWarehouse(tx, scope, warehouseId);
    const grouped = this.groupReturnedLines(lines);
    const movements: Array<{
      inventoryId: string;
      movementId: string;
      disposition: 'RESTOCK' | 'DAMAGED';
      quantity: number;
    }> = [];

    for (const group of grouped) {
      await this.assertVariant(tx, scope, group.productVariantId);
      const inventory = await tx.inventory.findUnique({
        where: {
          warehouseId_productVariantId: {
            warehouseId,
            productVariantId: group.productVariantId,
          },
        },
      });
      if (!inventory) {
        throw new ConflictException('Received return inventory evidence is missing');
      }
      this.assertInventoryOwnership(scope, inventory, warehouseId, group.productVariantId);
      this.assertCanonicalBalance(inventory);
      if (inventory.returned < group.quantity) {
        throw new ConflictException('Returned quantity requires reconciliation before inspection');
      }

      const restockQuantity = group.lines
        .filter((line) => line.disposition === 'RESTOCK')
        .reduce((sum, line) => sum + line.quantity, 0);
      const damagedQuantity = group.lines
        .filter((line) => line.disposition === 'DAMAGED')
        .reduce((sum, line) => sum + line.quantity, 0);
      if (restockQuantity + damagedQuantity !== group.quantity) {
        throw new BadRequestException('Every returned item requires a supported inspection disposition');
      }

      const now = new Date();
      const onHandAfter = inventory.onHand + restockQuantity;
      const availableAfter = inventory.available + restockQuantity;
      const damagedAfter = inventory.damaged + damagedQuantity;
      await this.updateInventory(tx, inventory, {
        onHand: onHandAfter,
        available: availableAfter,
        returned: inventory.returned - group.quantity,
        damaged: damagedAfter,
        status: this.statusFor(availableAfter, inventory),
        lastMovementAt: now,
      });

      let sequence = await this.nextSequence(tx, inventory.id);
      if (restockQuantity > 0) {
        const movementId = randomUUID();
        await tx.inventoryMovement.create({
          data: {
            id: movementId,
            tenantId: scope.tenantId,
            sequenceNumber: sequence,
            warehouseId,
            inventoryId: inventory.id,
            variantId: group.productVariantId,
            type: MovementType.RETURN,
            quantity: restockQuantity,
            quantityBefore: inventory.onHand,
            quantityAfter: onHandAfter,
            reason: 'Inspected return restored to sellable stock',
            referenceType: InventoryReferenceType.RETURN,
            referenceId: returnId,
            actorId: scope.membershipId ?? null,
            timestamp: now,
            metadata: {
              stockBucket: 'SELLABLE',
              returnItemIds: group.lines
                .filter((line) => line.disposition === 'RESTOCK')
                .map((line) => line.returnItemId),
              returnedBefore: inventory.returned,
              returnedAfter: inventory.returned - group.quantity,
            },
          },
        });
        movements.push({
          inventoryId: inventory.id,
          movementId,
          disposition: 'RESTOCK',
          quantity: restockQuantity,
        });
        sequence += 1n;
      }
      if (damagedQuantity > 0) {
        const movementId = randomUUID();
        await tx.inventoryMovement.create({
          data: {
            id: movementId,
            tenantId: scope.tenantId,
            sequenceNumber: sequence,
            warehouseId,
            inventoryId: inventory.id,
            variantId: group.productVariantId,
            type: MovementType.DAMAGE,
            quantity: damagedQuantity,
            quantityBefore: inventory.damaged,
            quantityAfter: damagedAfter,
            reason: 'Inspected return classified as damaged',
            referenceType: InventoryReferenceType.RETURN,
            referenceId: returnId,
            actorId: scope.membershipId ?? null,
            timestamp: now,
            metadata: {
              stockBucket: 'DAMAGED',
              returnItemIds: group.lines
                .filter((line) => line.disposition === 'DAMAGED')
                .map((line) => line.returnItemId),
              returnedBefore: inventory.returned,
              returnedAfter: inventory.returned - group.quantity,
              availableBefore: inventory.available,
              availableAfter: availableAfter,
            },
          },
        });
        movements.push({
          inventoryId: inventory.id,
          movementId,
          disposition: 'DAMAGED',
          quantity: damagedQuantity,
        });
      }
    }
    return movements;
  }

  private async loadOperationalEvidence(scope: InventoryOperationsScope, inventoryIds: string[]) {
    type Evidence = {
      picked: number;
      packed: number;
      shortage: number;
      activeReservations: number;
      oldestReservationAt: Date | null;
    };
    const result = new Map<string, Evidence>();
    if (!inventoryIds.length) return result;
    const now = new Date();
    const [fulfillment, reservations] = await Promise.all([
      this.prisma.fulfillmentItem.groupBy({
        by: ['inventoryId'],
        where: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          inventoryId: { in: inventoryIds },
          fulfillment: { status: { in: ACTIVE_FULFILLMENT_STATES } },
        },
        _sum: { pickedQuantity: true, packedQuantity: true, shortageQuantity: true },
      }),
      this.prisma.inventoryReservation.groupBy({
        by: ['inventoryId'],
        where: {
          tenantId: scope.tenantId,
          inventoryId: { in: inventoryIds },
          status: ReservationStatus.CREATED,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        _count: { _all: true },
        _min: { createdAt: true },
      }),
    ]);
    for (const inventoryId of inventoryIds) {
      result.set(inventoryId, {
        picked: 0,
        packed: 0,
        shortage: 0,
        activeReservations: 0,
        oldestReservationAt: null,
      });
    }
    for (const row of fulfillment) {
      if (!row.inventoryId) continue;
      const evidence = result.get(row.inventoryId);
      if (!evidence) continue;
      evidence.picked = row._sum.pickedQuantity ?? 0;
      evidence.packed = row._sum.packedQuantity ?? 0;
      evidence.shortage = row._sum.shortageQuantity ?? 0;
    }
    for (const row of reservations) {
      const evidence = result.get(row.inventoryId);
      if (!evidence) continue;
      evidence.activeReservations = row._count._all;
      evidence.oldestReservationAt = row._min.createdAt ?? null;
    }
    return result;
  }

  private groupReturnedLines(lines: ReturnedInventoryLine[]) {
    const grouped = new Map<
      string,
      {
        productVariantId: string;
        quantity: number;
        returnItemIds: string[];
        lines: ReturnedInventoryLine[];
      }
    >();
    for (const line of lines) {
      if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
        throw new BadRequestException('Return inventory quantity must be a positive integer');
      }
      const current = grouped.get(line.productVariantId) ?? {
        productVariantId: line.productVariantId,
        quantity: 0,
        returnItemIds: [],
        lines: [],
      };
      current.quantity += line.quantity;
      current.returnItemIds.push(line.returnItemId);
      current.lines.push(line);
      grouped.set(line.productVariantId, current);
    }
    if (!grouped.size) throw new BadRequestException('Return inventory items are required');
    return [...grouped.values()].sort((left, right) =>
      left.productVariantId.localeCompare(right.productVariantId),
    );
  }

  private async findOrCreateReturnInventory(
    tx: Prisma.TransactionClient,
    scope: InventoryOperationsScope,
    warehouseId: string,
    productVariantId: string,
  ) {
    let inventory = await tx.inventory.findUnique({
      where: { warehouseId_productVariantId: { warehouseId, productVariantId } },
    });
    if (!inventory) {
      inventory = await tx.inventory.create({
        data: { tenantId: scope.tenantId, warehouseId, productVariantId },
      });
    }
    this.assertInventoryOwnership(scope, inventory, warehouseId, productVariantId);
    return inventory;
  }

  private projectInventory(record: any, evidence?: any) {
    this.assertCanonicalBalance(record);
    return {
      id: record.id,
      warehouse: {
        id: record.warehouse.id,
        name: record.warehouse.name,
        code: record.warehouse.code,
        isActive: record.warehouse.isActive,
        operationalStatus: record.warehouse.operationalStatus,
      },
      product: { id: record.productVariant.product.id, name: record.productVariant.product.name },
      variant: {
        id: record.productVariant.id,
        name: record.productVariant.name,
        sku: record.productVariant.sku,
        barcode: record.productVariant.barcode,
      },
      stock: {
        onHand: record.onHand,
        reserved: record.reserved,
        allocated: record.allocated,
        available: record.available,
        picked: evidence?.picked ?? 0,
        packed: evidence?.packed ?? 0,
        shortage: evidence?.shortage ?? 0,
        damaged: record.damaged,
        returnedInspectionPending: record.returned,
        incoming: record.incoming,
        inTransit: record.transit,
      },
      reservations: {
        activeCount: evidence?.activeReservations ?? 0,
        oldestAt: evidence?.oldestReservationAt ?? null,
      },
      threshold: {
        minimum: record.minStockLevel,
        reorderPoint: record.reorderPoint,
        maximum: record.maxStockLevel,
      },
      status: record.status,
      lastMovementAt: record.lastMovementAt,
      updatedAt: record.updatedAt,
    };
  }

  private async findScopedInventory(client: any, scope: InventoryOperationsScope, inventoryId: string) {
    return client.inventory.findFirst({
      where: {
        id: inventoryId,
        tenantId: scope.tenantId,
        warehouse: { tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null },
        productVariant: {
          tenantId: scope.tenantId,
          product: { tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null },
        },
      },
      select: inventoryProjection,
    });
  }

  private async assertStore(client: any, scope: InventoryOperationsScope) {
    const store = await client.store.findFirst({
      where: { id: scope.storeId, tenantId: scope.tenantId, isActive: true },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  private async assertWarehouse(
    client: any,
    scope: InventoryOperationsScope,
    warehouseId: string,
    requireActive = true,
  ) {
    const warehouse = await client.warehouse.findFirst({
      where: {
        id: warehouseId,
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        deletedAt: null,
        ...(requireActive ? { isActive: true, operationalStatus: 'ACTIVE' } : {}),
      },
      select: {
        id: true,
        name: true,
        code: true,
        type: true,
        operationalStatus: true,
        isActive: true,
        isDefault: true,
        updatedAt: true,
      },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found in store scope');
    return warehouse;
  }

  private async assertVariant(client: any, scope: InventoryOperationsScope, variantId: string) {
    const variant = await client.productVariant.findFirst({
      where: {
        id: variantId,
        tenantId: scope.tenantId,
        isActive: true,
        product: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          deletedAt: null,
        },
      },
      select: { id: true },
    });
    if (!variant) throw new NotFoundException('Product variant not found in store scope');
    return variant;
  }

  private assertInventoryOwnership(scope: InventoryOperationsScope, inventory: any, warehouseId: string, variantId: string) {
    if (
      inventory.tenantId !== scope.tenantId ||
      inventory.warehouseId !== warehouseId ||
      inventory.productVariantId !== variantId
    ) {
      throw new BadRequestException('Inventory ownership evidence is inconsistent');
    }
  }

  private assertCanonicalBalance(inventory: any) {
    const values = [
      inventory.onHand,
      inventory.reserved,
      inventory.available,
      inventory.allocated,
      inventory.damaged,
      inventory.returned,
    ];
    if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
      throw new ConflictException('Inventory balance requires reconciliation before it can be used');
    }
    if (inventory.available !== inventory.onHand - inventory.reserved - inventory.allocated) {
      throw new ConflictException('Inventory balance requires reconciliation before it can be used');
    }
  }

  private assertAdjustmentInput(dto: AdjustInventoryDto) {
    if (!Object.values(AdjustmentReason).includes(dto.reason)) {
      throw new BadRequestException('A valid adjustment reason is required');
    }
    if (!Number.isSafeInteger(dto.quantityChange) || dto.quantityChange === 0) {
      throw new BadRequestException('Adjustment quantity must be a non-zero integer');
    }
    if (dto.reason === AdjustmentReason.FOUND && dto.quantityChange < 0) {
      throw new BadRequestException('FOUND adjustments must increase stock');
    }
    if (
      [AdjustmentReason.SHRINKAGE, AdjustmentReason.EXPIRED].includes(dto.reason) &&
      dto.quantityChange > 0
    ) {
      throw new BadRequestException(`${dto.reason} adjustments must decrease stock`);
    }
  }

  private async updateInventory(client: any, inventory: any, data: Record<string, unknown>) {
    const updated = await client.inventory.updateMany({
      where: {
        id: inventory.id,
        tenantId: inventory.tenantId,
        version: inventory.version,
      },
      data: { ...data, version: { increment: 1 } },
    });
    if (updated.count !== 1) {
      const conflict: any = new Error('Concurrent inventory update');
      conflict.code = 'P2034';
      throw conflict;
    }
  }

  private async nextSequence(client: any, inventoryId: string): Promise<bigint> {
    const aggregate = await client.inventoryMovement.aggregate({
      where: { inventoryId },
      _max: { sequenceNumber: true },
    });
    return (aggregate._max.sequenceNumber ?? 0n) + 1n;
  }

  private statusFor(available: number, inventory: any): InventoryStatus {
    if (available <= 0) return InventoryStatus.OUT_OF_STOCK;
    const threshold = Math.max(inventory.minStockLevel ?? 0, inventory.reorderPoint ?? 0);
    return threshold > 0 && available <= threshold
      ? InventoryStatus.LOW_STOCK
      : InventoryStatus.HEALTHY;
  }

  private async serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error: any) {
        const retryable = error?.code === 'P2034' || error?.code === 'P2002';
        if (!retryable) throw error;
        if (attempt === 3) {
          throw new ConflictException('Inventory changed concurrently; retry the operation');
        }
      }
    }
    throw new ConflictException('Inventory operation could not be completed');
  }

  private async auditChange(
    scope: InventoryOperationsScope,
    action: string,
    entityId: string,
    metadata: Record<string, unknown>,
  ) {
    await this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.userId,
      membershipId: scope.membershipId,
      module: 'InventoryOperations',
      action,
      entityType: action === 'inventory.transfer' ? 'InventoryTransfer' : 'Inventory',
      entityId,
      metadata,
    });
  }

}
