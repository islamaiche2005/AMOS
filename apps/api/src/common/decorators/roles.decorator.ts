import { SetMetadata } from '@nestjs/common';
import { TenantRole } from '@amos/shared';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: TenantRole[]) => SetMetadata(ROLES_KEY, roles);
