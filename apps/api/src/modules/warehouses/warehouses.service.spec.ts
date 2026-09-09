import { ConflictException, NotFoundException } from '@nestjs/common';
import { InventoryStatus, WarehouseOperationalStatus, WarehouseType } from '@prisma/client';
import { WarehousesService, WarehouseScope } from './warehouses.service';

describe('WarehousesService store-scoped management', () => {
  const scope: WarehouseScope = {
    tenantId: 'tenant-1',
    storeId: 'store-1',
    userId: 'user-1',
    membershipId: 'membership-1',
  };
  let prisma: any;
  let audit: any;
  let service: WarehousesService;

  const warehouse = (overrides: Record<string, unknown> = {}) => ({
    id: 'warehouse-1',
    storeId: scope.storeId,
    name: 'المستودع الرئيسي',
    code: 'MAIN-01',
    type: WarehouseType.MAIN,
    operationalStatus: WarehouseOperationalStatus.ACTIVE,
    description: null,
    address: { wilaya: 'الجزائر', commune: 'الجزائر الوسطى', addressLine: 'حي الأعمال', providerToken: 'drop' },
    isActive: true,
    isDefault: false,
    createdAt: new Date('2026-09-01T10:00:00Z'),
    updatedAt: new Date('2026-09-01T10:00:00Z'),
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      store: { findFirst: jest.fn().mockResolvedValue({ id: scope.storeId }) },
      warehouse: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(warehouse()),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue(warehouse()),
        update: jest.fn().mockResolvedValue(warehouse()),
      },
      inventory: { groupBy: jest.fn().mockResolvedValue([]) },
    };
    audit = { logAction: jest.fn().mockResolvedValue(undefined) };
    service = new WarehousesService(prisma, audit);
  });

  it('lists only the explicit tenant/store with bounded deterministic ordering', async () => {
    prisma.warehouse.findMany.mockResolvedValue([warehouse()]);
    prisma.warehouse.count.mockResolvedValue(1);
    prisma.inventory.groupBy
      .mockResolvedValueOnce([{
        warehouseId: 'warehouse-1',
        _count: { _all: 2 },
        _sum: { onHand: 8, reserved: 2, available: 6, damaged: 1, returned: 0 },
      }])
      .mockResolvedValueOnce([{ warehouseId: 'warehouse-1', _count: { _all: 1 } }]);

    const result = await service.findAll(scope, { page: 2, limit: 10, search: ' MAIN ' });

    expect(prisma.store.findFirst).toHaveBeenCalledWith({
      where: { id: scope.storeId, tenantId: scope.tenantId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    expect(prisma.warehouse.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null }),
      skip: 10,
      take: 10,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    }));
    expect(result.items[0].totals).toEqual(expect.objectContaining({ available: 6, lowStockItems: 1 }));
    expect(result.items[0].address).not.toHaveProperty('providerToken');
    expect(result.meta).toEqual({ total: 1, page: 2, limit: 10, totalPages: 1 });
  });

  it('creates a warehouse in the explicit store without creating inventory', async () => {
    prisma.warehouse.create.mockResolvedValue(warehouse({ isActive: false, operationalStatus: WarehouseOperationalStatus.INACTIVE }));
    const result = await service.create(scope, {
      name: '  المستودع الرئيسي  ',
      code: 'MAIN-01',
      isActive: false,
      address: { wilaya: ' الجزائر ', commune: ' باب الزوار ', addressLine: ' الحي التجاري ' },
    });
    expect(prisma.warehouse.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        name: 'المستودع الرئيسي',
        isActive: false,
        operationalStatus: WarehouseOperationalStatus.INACTIVE,
        address: { wilaya: 'الجزائر', commune: 'باب الزوار', addressLine: 'الحي التجاري' },
      }),
    }));
    expect(prisma.inventory.create).toBeUndefined();
    expect(audit.logAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'warehouse.create', storeId: scope.storeId }));
    expect(result.storeId).toBe(scope.storeId);
  });

  it('keeps inactive warehouse detail readable for historical evidence', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(warehouse({ isActive: false, operationalStatus: WarehouseOperationalStatus.INACTIVE }));
    await service.findOne(scope, 'warehouse-1');
    expect(prisma.warehouse.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'warehouse-1', tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null },
    }));
  });

  it('fails closed for a warehouse outside the selected store', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    await expect(service.findOne(scope, 'foreign')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates only mutable fields and synchronizes active semantics', async () => {
    prisma.warehouse.update.mockResolvedValue(warehouse({ isActive: false, operationalStatus: WarehouseOperationalStatus.INACTIVE }));
    await service.update(scope, 'warehouse-1', { name: 'مستودع ب', isActive: false });
    expect(prisma.warehouse.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'warehouse-1', tenantId: scope.tenantId, storeId: scope.storeId },
      data: expect.objectContaining({
        name: 'مستودع ب',
        isActive: false,
        operationalStatus: WarehouseOperationalStatus.INACTIVE,
      }),
    }));
    expect(prisma.warehouse.update.mock.calls[0][0].data).not.toHaveProperty('storeId');
    expect(audit.logAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'warehouse.update' }));
  });

  it('does not update anything when scoped ownership validation fails', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    await expect(service.update(scope, 'foreign', { isActive: false })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.warehouse.update).not.toHaveBeenCalled();
  });

  it('rejects a tenant-wide duplicate warehouse code', async () => {
    prisma.warehouse.findUnique.mockResolvedValue({ id: 'warehouse-2' });
    await expect(service.create(scope, { name: 'مستودع', code: 'MAIN-01' }))
      .rejects.toBeInstanceOf(ConflictException);
    expect(prisma.warehouse.create).not.toHaveBeenCalled();
  });

  it('passes active and low-stock filters to scoped reads', async () => {
    await service.findAll(scope, { page: 1, limit: 20, active: false });
    expect(prisma.warehouse.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ isActive: false }),
    }));
    expect(prisma.inventory.groupBy).not.toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: InventoryStatus.HEALTHY }),
    }));
  });
});
