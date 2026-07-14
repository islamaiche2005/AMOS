import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    tenantId: string;
    membershipId: string;
    role: import('@amos/shared').TenantRole;
    isSuperAdmin: boolean;
  };
}
