import { TenantRole, OrderStatus } from '@amos/shared';
import type { PaginationMeta } from '@amos/shared';

export { TenantRole, OrderStatus };
export type { PaginationMeta };

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  membershipId: string;
  role: TenantRole;
  isSuperAdmin: boolean;
  avatarUrl?: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  planId: string;
  isActive: boolean;
  createdAt: string;
}

export interface Store {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
}
