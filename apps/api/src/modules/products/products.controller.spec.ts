import { ProductsController } from './products.controller';

describe('ProductsController explicit store contract', () => {
  let service: any;
  let controller: ProductsController;

  beforeEach(() => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    controller = new ProductsController(service);
  });

  it('passes the route store to product creation', async () => {
    const input = { name: 'قميص', price: 1500 };
    await controller.create('tenant-1', 'user-1', '11111111-1111-4111-8111-111111111111', input);
    expect(service.create).toHaveBeenCalledWith(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      'user-1',
      input,
    );
  });

  it('passes the route store to bounded product listing', async () => {
    const query = { page: 1, limit: 20 };
    await controller.findAll('tenant-1', '11111111-1111-4111-8111-111111111111', query);
    expect(service.findAll).toHaveBeenCalledWith(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      query,
    );
  });

  it('passes both store and product identity to detail lookup', async () => {
    await controller.findOne(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    );
    expect(service.findOne).toHaveBeenCalledWith(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    );
  });
});
