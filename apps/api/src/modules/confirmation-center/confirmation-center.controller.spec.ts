import { Reflector } from '@nestjs/core';
import { Permissions } from '@amos/shared';
import { PERMISSIONS_KEY } from '../../common/decorators/permissions.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ConfirmationCenterController } from './confirmation-center.controller';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RecordConfirmationAttemptDto } from './dto/confirmation-center.dto';

describe('ConfirmationCenterController RBAC', () => {
  const permissionsFor = (method: keyof ConfirmationCenterController) => Reflect.getMetadata(
    PERMISSIONS_KEY,
    ConfirmationCenterController.prototype[method],
  );

  it('uses distinct explicit permissions for queue, detail, attempt, transition, and assignment', () => {
    expect(permissionsFor('list')).toEqual([Permissions.CONFIRMATION_QUEUE_READ]);
    expect(permissionsFor('listAssignees')).toEqual([Permissions.CONFIRMATION_ASSIGN]);
    expect(permissionsFor('detail')).toEqual([Permissions.CONFIRMATION_DETAIL_READ]);
    expect(permissionsFor('recordAttempt')).toEqual([Permissions.CONFIRMATION_ATTEMPT_CREATE]);
    expect(permissionsFor('transition')).toEqual([Permissions.CONFIRMATION_TRANSITION]);
    expect(permissionsFor('assign')).toEqual([Permissions.CONFIRMATION_ASSIGN]);
  });

  it('fails a transition closed when the membership lacks transition permission', async () => {
    const authorization = { checkPermissions: jest.fn().mockResolvedValue(false) };
    const guard = new PermissionGuard(new Reflector(), authorization as any);
    const context: any = {
      getHandler: () => ConfirmationCenterController.prototype.transition,
      getClass: () => ConfirmationCenterController,
      switchToHttp: () => ({ getRequest: () => ({ user: { isSuperAdmin: false }, tenantMembership: { id: 'membership-1' } }) }),
    };
    await expect(guard.canActivate(context)).resolves.toBe(false);
    expect(authorization.checkPermissions).toHaveBeenCalledWith('membership-1', false, [Permissions.CONFIRMATION_TRANSITION]);
  });
});

describe('Confirmation Center DTO safety', () => {
  it('rejects an invalid attempt outcome', async () => {
    const errors = await validate(plainToInstance(RecordConfirmationAttemptDto, { outcome: 'CONFIRMED' }));
    expect(errors.some((error) => error.property === 'outcome')).toBe(true);
  });

  it('bounds attempt notes and rejects client timestamps', async () => {
    const longNoteErrors = await validate(plainToInstance(RecordConfirmationAttemptDto, {
      outcome: 'ANSWERED', notes: 'x'.repeat(501),
    }));
    expect(longNoteErrors.some((error) => error.property === 'notes')).toBe(true);

    const timestampErrors = await validate(plainToInstance(RecordConfirmationAttemptDto, {
      outcome: 'ANSWERED', occurredAt: '2020-01-01T00:00:00Z', actorId: 'foreign-user',
    }), { whitelist: true, forbidNonWhitelisted: true });
    expect(timestampErrors.map((error) => error.property)).toEqual(expect.arrayContaining(['occurredAt', 'actorId']));
  });
});
