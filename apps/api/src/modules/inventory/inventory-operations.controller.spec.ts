import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { InventoryOperationsController } from './inventory-operations.controller';
import {
  AdjustInventoryDto,
  InventoryOperationsQueryDto,
  ReceiveInventoryDto,
  TransferInventoryOperationDto,
} from './dto/inventory-operations.dto';

describe('InventoryOperationsController RBAC', () => {
  const permissionsFor = (method: keyof InventoryOperationsController) =>
    Reflect.getMetadata(PERMISSIONS_KEY, InventoryOperationsController.prototype[method]);

  it('uses explicit read, receive, adjust, and transfer permissions', () => {
    expect(permissionsFor('list')).toEqual([Permissions.INVENTORY_READ]);
    expect(permissionsFor('detail')).toEqual([Permissions.INVENTORY_READ]);
    expect(permissionsFor('movementHistory')).toEqual([Permissions.INVENTORY_READ]);
    expect(permissionsFor('listWarehouses')).toEqual([Permissions.INVENTORY_READ]);
    expect(permissionsFor('receive')).toEqual([Permissions.INVENTORY_RECEIVE]);
    expect(permissionsFor('adjust')).toEqual([Permissions.INVENTORY_ADJUST]);
    expect(permissionsFor('transfer')).toEqual([Permissions.INVENTORY_TRANSFER]);
  });
});

describe('Inventory operations DTO safety', () => {
  const warehouseId = 'c184c42f-6af3-4cb6-9b9a-9c0a6bce7f0d';
  const destinationId = '82de3248-f0f2-4396-b56a-18c7a8c13d7f';
  const variantId = '9f77f928-0e0f-4bc5-9b1e-8ac1d578cf76';

  it('rejects zero, negative, and fractional receipts', async () => {
    for (const quantity of [0, -1, 1.5]) {
      const errors = await validate(plainToInstance(ReceiveInventoryDto, {
        warehouseId,
        productVariantId: variantId,
        quantity,
      }));
      expect(errors.map((error) => error.property)).toContain('quantity');
    }
  });

  it('requires an adjustment reason and bounds notes', async () => {
    const errors = await validate(plainToInstance(AdjustInventoryDto, {
      quantityChange: 1,
      note: 'x'.repeat(501),
    }));
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['reason', 'note']),
    );
  });

  it('requires positive transfer quantity and explicit warehouse identifiers', async () => {
    const invalid = await validate(plainToInstance(TransferInventoryOperationDto, {
      sourceWarehouseId: warehouseId,
      destinationWarehouseId: destinationId,
      productVariantId: variantId,
      quantity: 0,
    }));
    const valid = await validate(plainToInstance(TransferInventoryOperationDto, {
      sourceWarehouseId: warehouseId,
      destinationWarehouseId: destinationId,
      productVariantId: variantId,
      quantity: 2,
    }));
    expect(invalid.map((error) => error.property)).toContain('quantity');
    expect(valid).toHaveLength(0);
  });

  it('caps pagination and rejects unbounded search', async () => {
    const errors = await validate(plainToInstance(InventoryOperationsQueryDto, {
      page: 1,
      limit: 101,
      search: 'x'.repeat(101),
    }));
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['limit', 'search']),
    );
  });
});
