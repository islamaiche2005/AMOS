import { MediaController } from './media.controller';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';

describe('MediaController explicit store contract', () => {
  let service: any;
  let controller: MediaController;

  beforeEach(() => {
    service = {
      findAllForStore: jest.fn(),
      getByIdForStore: jest.fn(),
    };
    controller = new MediaController(service);
  });

  it('lists only through tenant and explicit store scope', async () => {
    const query = { take: 20 };
    await controller.findAll('tenant-1', '11111111-1111-4111-8111-111111111111', query);
    expect(service.findAllForStore).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      storeId: '11111111-1111-4111-8111-111111111111',
      take: 20,
    });
  });

  it('reads one asset only through tenant and explicit store scope', async () => {
    await controller.findOne(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    );
    expect(service.getByIdForStore).toHaveBeenCalledWith(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    );
  });

  it('requires product-read RBAC for every protected media read', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, MediaController.prototype.findAll))
      .toEqual([Permissions.PRODUCTS_READ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, MediaController.prototype.findOne))
      .toEqual([Permissions.PRODUCTS_READ]);
  });
});
