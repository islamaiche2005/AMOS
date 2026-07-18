
export interface JwtPayload {
  sub: string;
  email: string;
  tenantId?: string;
  membershipId?: string;
  isSuperAdmin: boolean;
}
