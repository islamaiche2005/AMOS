import { TenantRole } from '@amos/shared';

export interface JwtPayload {
  sub: string;
  email: string;
  tenantId: string;
  membershipId: string;
  role: TenantRole;
  isSuperAdmin: boolean;
}
