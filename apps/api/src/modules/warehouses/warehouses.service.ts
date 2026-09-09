import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InventoryStatus, Prisma, WarehouseOperationalStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateWarehouseDto, WarehouseAddressDto } from './dto/create-warehouse.dto';
import { QueryWarehouseDto } from './dto/query-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

export interface WarehouseScope {
  tenantId: string;
  storeId: string;
  userId?: string;
  membershipId?: string;
}

const warehouseSelect = {
  id: true,
  storeId: true,
  name: true,
  code: true,
  type: true,
  operationalStatus: true,
  description: true,
  address: true,
  isActive: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WarehouseSelect;

type WarehouseRecord = Prisma.WarehouseGetPayload<{ select: typeof warehouseSelect }>;

@Injectable()
export class WarehousesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(scope: WarehouseScope, dto: CreateWarehouseDto) {
    await this.assertStore(scope);
    const code = dto.code.trim().toUpperCase();
    await this.assertCodeAvailable(scope.tenantId, code);

    try {
      const warehouse = await this.prisma.warehouse.create({
        data: {
          tenantId: scope.tenantId,
          storeId: scope.storeId,
          name: dto.name.trim(),
          code,
          description: this.optionalText(dto.description),
          address: dto.address === undefined ? undefined : this.normalizeAddress(dto.address),
          isActive: dto.isActive ?? true,
          operationalStatus: dto.isActive === false
            ? WarehouseOperationalStatus.INACTIVE
            : WarehouseOperationalStatus.ACTIVE,
        },
        select: warehouseSelect,
      });
      await this.auditChange(scope, 'warehouse.create', warehouse.id, undefined, warehouse);
      return this.project(warehouse);
    } catch (error) {
      this.rethrowCodeConflict(error);
    }
  }

  async findAll(scope: WarehouseScope, query: QueryWarehouseDto) {
    await this.assertStore(scope);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.WarehouseWhereInput = {
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      deletedAt: null,
      ...(query.active === undefined ? {} : { isActive: query.active }),
      ...(search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { code: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [warehouses, total] = await Promise.all([
      this.prisma.warehouse.findMany({
        where,
        select: warehouseSelect,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.warehouse.count({ where }),
    ]);
    const totals = await this.inventoryTotals(scope, warehouses.map((warehouse) => warehouse.id));
    return {
      items: warehouses.map((warehouse) => this.project(warehouse, totals.get(warehouse.id))),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(scope: WarehouseScope, id: string) {
    await this.assertStore(scope);
    const warehouse = await this.findScoped(scope, id);
    if (!warehouse) throw new NotFoundException('Warehouse not found in store scope');
    const totals = await this.inventoryTotals(scope, [id]);
    return this.project(warehouse, totals.get(id));
  }

  async update(scope: WarehouseScope, id: string, dto: UpdateWarehouseDto) {
    await this.assertStore(scope);
    const before = await this.findScoped(scope, id);
    if (!before) throw new NotFoundException('Warehouse not found in store scope');

    const code = dto.code?.trim().toUpperCase();
    if (code && code !== before.code) await this.assertCodeAvailable(scope.tenantId, code, id);
    const data: Prisma.WarehouseUpdateInput = {
      ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
      ...(code === undefined ? {} : { code }),
      ...(dto.description === undefined ? {} : { description: this.optionalText(dto.description) }),
      ...(dto.address === undefined ? {} : { address: this.normalizeAddress(dto.address) }),
      ...(dto.isActive === undefined ? {} : {
        isActive: dto.isActive,
        operationalStatus: dto.isActive
          ? WarehouseOperationalStatus.ACTIVE
          : WarehouseOperationalStatus.INACTIVE,
      }),
    };

    try {
      const warehouse = await this.prisma.warehouse.update({
        where: { id, tenantId: scope.tenantId, storeId: scope.storeId },
        data,
        select: warehouseSelect,
      });
      await this.auditChange(scope, 'warehouse.update', id, before, warehouse);
      const totals = await this.inventoryTotals(scope, [id]);
      return this.project(warehouse, totals.get(id));
    } catch (error) {
      this.rethrowCodeConflict(error);
    }
  }

  private async assertStore(scope: WarehouseScope) {
    const store = await this.prisma.store.findFirst({
      where: { id: scope.storeId, tenantId: scope.tenantId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found');
  }

  private findScoped(scope: WarehouseScope, id: string) {
    return this.prisma.warehouse.findFirst({
      where: { id, tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null },
      select: warehouseSelect,
    });
  }

  private async assertCodeAvailable(tenantId: string, code: string, ignoredId?: string) {
    const existing = await this.prisma.warehouse.findUnique({
      where: { tenantId_code: { tenantId, code } },
      select: { id: true },
    });
    if (existing && existing.id !== ignoredId) {
      throw new ConflictException('Warehouse code already exists in this tenant');
    }
  }

  private async inventoryTotals(scope: WarehouseScope, warehouseIds: string[]) {
    type Totals = ReturnType<WarehousesService['emptyTotals']>;
    const result = new Map<string, Totals>();
    if (!warehouseIds.length) return result;
    const [totals, lowStock] = await Promise.all([
      this.prisma.inventory.groupBy({
        by: ['warehouseId'],
        where: { tenantId: scope.tenantId, warehouseId: { in: warehouseIds } },
        _count: { _all: true },
        _sum: { onHand: true, reserved: true, available: true, damaged: true, returned: true },
      }),
      this.prisma.inventory.groupBy({
        by: ['warehouseId'],
        where: {
          tenantId: scope.tenantId,
          warehouseId: { in: warehouseIds },
          status: { in: [InventoryStatus.LOW_STOCK, InventoryStatus.OUT_OF_STOCK] },
        },
        _count: { _all: true },
      }),
    ]);
    const lowByWarehouse = new Map(lowStock.map((row) => [row.warehouseId, row._count._all]));
    for (const row of totals) {
      result.set(row.warehouseId, {
        inventoryItems: row._count._all,
        onHand: row._sum.onHand ?? 0,
        reserved: row._sum.reserved ?? 0,
        available: row._sum.available ?? 0,
        damaged: row._sum.damaged ?? 0,
        returnedInspectionPending: row._sum.returned ?? 0,
        lowStockItems: lowByWarehouse.get(row.warehouseId) ?? 0,
      });
    }
    return result;
  }

  private project(record: WarehouseRecord, totals?: ReturnType<WarehousesService['emptyTotals']>) {
    return { ...record, address: this.safeAddress(record.address), totals: totals ?? this.emptyTotals() };
  }

  private emptyTotals() {
    return {
      inventoryItems: 0,
      onHand: 0,
      reserved: 0,
      available: 0,
      damaged: 0,
      returnedInspectionPending: 0,
      lowStockItems: 0,
    };
  }

  private normalizeAddress(address: WarehouseAddressDto) {
    return {
      wilaya: this.optionalText(address.wilaya),
      commune: this.optionalText(address.commune),
      addressLine: this.optionalText(address.addressLine),
    };
  }

  private safeAddress(address: unknown): WarehouseAddressDto | null {
    if (!address || typeof address !== 'object' || Array.isArray(address)) return null;
    const value = address as Record<string, unknown>;
    return {
      ...(typeof value.wilaya === 'string' ? { wilaya: value.wilaya } : {}),
      ...(typeof value.commune === 'string' ? { commune: value.commune } : {}),
      ...(typeof value.addressLine === 'string' ? { addressLine: value.addressLine } : {}),
    };
  }

  private optionalText(value?: string) {
    return value?.trim() || null;
  }

  private async auditChange(
    scope: WarehouseScope,
    action: string,
    entityId: string,
    before?: WarehouseRecord,
    after?: WarehouseRecord,
  ) {
    await this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.userId,
      membershipId: scope.membershipId,
      module: 'Warehouses',
      action,
      entityType: 'Warehouse',
      entityId,
      before: before ? this.auditProjection(before) : undefined,
      after: after ? this.auditProjection(after) : undefined,
    });
  }

  private auditProjection(record: WarehouseRecord) {
    return {
      name: record.name,
      code: record.code,
      isActive: record.isActive,
      address: this.safeAddress(record.address),
    };
  }

  private rethrowCodeConflict(error: unknown): never {
    if ((error as { code?: string }).code === 'P2002') {
      throw new ConflictException('Warehouse code already exists in this tenant');
    }
    throw error;
  }
}
