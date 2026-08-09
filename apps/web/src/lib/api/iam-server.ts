import { getServerApiClient } from '../server-auth';
import type { TeamMember, TenantInvitation } from './iam';

export async function getMembers(): Promise<TeamMember[]> {
  const client = await getServerApiClient();
  const res = await client.get('/iam/teams/members');
  return res.data;
}

export async function getInvitations(): Promise<TenantInvitation[]> {
  const client = await getServerApiClient();
  const res = await client.get('/iam/invitations');
  return res.data;
}
