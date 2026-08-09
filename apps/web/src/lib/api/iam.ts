import { apiClient } from '../api-client';
import { DESIGN_SYSTEM } from '../design-system';

export interface TeamMember {
  id: string;
  tenantId: string;
  userId: string;
  roleId: string;
  isOwner: boolean;
  joinedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  role: {
    id: string;
    name: string;
  };
}

export interface TenantInvitation {
  id: string;
  tenantId: string;
  email: string;
  roleId: string | null;
  teamId: string | null;
  token: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
  role: {
    id: string;
    name: string;
  } | null;
  invitedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
}

export const iamApi = {
  async getMembers(): Promise<TeamMember[]> {
    const res = await apiClient.get('/iam/teams/members');
    return res.data;
  },

  async removeMember(id: string): Promise<void> {
    await apiClient.delete(`/iam/teams/members/${id}`);
  },

  async getInvitations(): Promise<TenantInvitation[]> {
    const res = await apiClient.get('/iam/invitations');
    return res.data;
  },

  async inviteUser(email: string, roleId: string): Promise<TenantInvitation> {
    const res = await apiClient.post('/iam/invitations', { email, roleId });
    return res.data;
  },

  async revokeInvitation(id: string): Promise<void> {
    await apiClient.patch(`/iam/invitations/${id}/revoke`, {});
  }
};

