import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReturnDisposition } from '@prisma/client';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import {
  CreateReturnDto,
  InspectReturnDto,
  ReceiveReturnDto,
  ReturnActionNoteDto,
  ReturnOperationsQueryDto,
} from './dto/return-operations.dto';
import { ReturnOperationsController } from './return-operations.controller';

describe('ReturnOperationsController RBAC', () => {
  const permissionsFor = (method: keyof ReturnOperationsController) =>
    Reflect.getMetadata(PERMISSIONS_KEY, ReturnOperationsController.prototype[method]);

  it('uses explicit read, manage, receive, and inspect permissions', () => {
    expect(permissionsFor('list')).toEqual([Permissions.RETURNS_READ]);
    expect(permissionsFor('detail')).toEqual([Permissions.RETURNS_READ]);
    expect(permissionsFor('create')).toEqual([Permissions.RETURNS_MANAGE]);
    expect(permissionsFor('markInTransit')).toEqual([Permissions.RETURNS_MANAGE]);
    expect(permissionsFor('close')).toEqual([Permissions.RETURNS_MANAGE]);
    expect(permissionsFor('receive')).toEqual([Permissions.RETURNS_RECEIVE]);
    expect(permissionsFor('inspect')).toEqual([Permissions.RETURNS_INSPECT]);
  });
});

describe('Return operations DTO safety', () => {
  const orderId = '1cb754c7-481d-4d5f-b1ac-0e31f6c7ac55';
  const orderItemId = 'd0e8f769-6747-4b7c-aee6-7ca6d61e1da8';
  const returnItemId = 'e1bc1e7a-523f-49e0-896f-740129796091';
  const warehouseId = 'b43961ad-661c-4cc9-b151-2f37e274b05c';

  it('rejects zero, negative, fractional, and excessive return quantities', async () => {
    for (const quantity of [0, -1, 1.5, 1_000_001]) {
      const errors = await validate(plainToInstance(CreateReturnDto, {
        orderId,
        reason: 'Customer return',
        items: [{ orderItemId, quantity }],
      }));
      expect(errors.map((error) => error.property)).toContain('items');
    }
  });

  it('requires explicit warehouse and exact positive receipt lines', async () => {
    const errors = await validate(plainToInstance(ReceiveReturnDto, {
      warehouseId: 'not-a-warehouse-id',
      items: [{ returnItemId, quantity: 0 }],
    }));
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['warehouseId', 'items']),
    );
  });

  it('accepts persisted dispositions at the DTO boundary for service-level stock-bucket policy', async () => {
    const dto = plainToInstance(InspectReturnDto, {
      items: [{ returnItemId, disposition: ReturnDisposition.RESTOCK }],
      note: 'Packaging intact',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('bounds notes, reasons, pagination, and order reference filters', async () => {
    const noteErrors = await validate(plainToInstance(ReturnActionNoteDto, {
      note: 'x'.repeat(501),
    }));
    const createErrors = await validate(plainToInstance(CreateReturnDto, {
      orderId,
      reason: 'x'.repeat(501),
      items: [{ orderItemId, quantity: 1 }],
    }));
    const queryErrors = await validate(plainToInstance(ReturnOperationsQueryDto, {
      page: 1,
      limit: 101,
      orderReference: 'x'.repeat(81),
    }));
    expect(noteErrors.map((error) => error.property)).toContain('note');
    expect(createErrors.map((error) => error.property)).toContain('reason');
    expect(queryErrors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['limit', 'orderReference']),
    );
  });
});
