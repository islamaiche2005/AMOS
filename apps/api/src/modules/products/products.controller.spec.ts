import { ProductsController } from './products.controller';
import { UnsupportedMediaTypeException } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';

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
      uploadMedia: jest.fn(),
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

  it('passes upload bytes only through the explicit store and product route', async () => {
    const file = {
      buffer: Buffer.from('image'),
      originalname: '../merchant-photo.png',
      mimetype: 'image/png',
    } as any;
    await controller.uploadMedia(
      'tenant-1',
      'user-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      { altText: 'صورة المنتج' },
      file,
    );
    expect(service.uploadMedia).toHaveBeenCalledWith(
      'tenant-1',
      '11111111-1111-4111-8111-111111111111',
      'user-1',
      '22222222-2222-4222-8222-222222222222',
      file.buffer,
      '../merchant-photo.png',
      'صورة المنتج',
    );
  });

  it('rejects executable and arbitrary upload MIME types before service mutation', async () => {
    await expect(controller.uploadMedia(
      'tenant-1',
      'user-1',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      {},
      { buffer: Buffer.from('binary'), originalname: 'payload.php', mimetype: 'application/x-httpd-php' } as any,
    )).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
    expect(service.uploadMedia).not.toHaveBeenCalled();
  });

  it('requires products-update RBAC for every product media mutation', () => {
    for (const handler of [
      ProductsController.prototype.uploadMedia,
      ProductsController.prototype.attachMedia,
      ProductsController.prototype.setFeaturedMedia,
      ProductsController.prototype.reorderMedia,
      ProductsController.prototype.detachMedia,
    ]) {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([Permissions.PRODUCTS_UPDATE]);
    }
  });
});
