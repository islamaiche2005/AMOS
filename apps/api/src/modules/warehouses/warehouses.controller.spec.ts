import { WarehousesController } from './warehouses.controller';

describe('WarehousesController explicit store contract', () => {
  const tenantId = 'tenant-1';
  const storeId = '11111111-1111-4111-8111-111111111111';
  const warehouseId = '22222222-2222-4222-8222-222222222222';
  const user = { userId: 'user-1', membershipId: 'membership-1' };
  let service: any;
  let controller: WarehousesController;

  beforeEach(() => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
    };
    controller = new WarehousesController(service);
  });

  it('passes tenant, store, and actor scope to creation', async () => {
    const input = { name: 'مستودع', code: 'MAIN-01' };
    await controller.create(tenantId, user, storeId, input);
    expect(service.create).toHaveBeenCalledWith(
      { tenantId, storeId, userId: user.userId, membershipId: user.membershipId },
      input,
    );
  });

  it('passes bounded query values to the store-scoped list', async () => {
    const query = { page: 2, limit: 10, active: true };
    await controller.findAll(tenantId, user, storeId, query);
    expect(service.findAll).toHaveBeenCalledWith(
      { tenantId, storeId, userId: user.userId, membershipId: user.membershipId },
      query,
    );
  });

  it('passes both store and warehouse identity to detail', async () => {
    await controller.findOne(tenantId, user, storeId, warehouseId);
    expect(service.findOne).toHaveBeenCalledWith(
      { tenantId, storeId, userId: user.userId, membershipId: user.membershipId },
      warehouseId,
    );
  });

  it('passes mutable fields without accepting a route tenant override', async () => {
    const input = { name: 'مستودع محدث', isActive: false };
    await controller.update(tenantId, user, storeId, warehouseId, input);
    expect(service.update).toHaveBeenCalledWith(
      { tenantId, storeId, userId: user.userId, membershipId: user.membershipId },
      warehouseId,
      input,
    );
  });
});
