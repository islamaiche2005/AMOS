import React from 'react';
import { getMembers, getInvitations } from '@/lib/api/iam-server';
import { TeamManagementDashboard } from '@/components/iam/TeamManagementDashboard';
import { getServerSession } from '@/lib/server-auth';

export const metadata = {
  title: 'Team Management | AMOS',
};

export default async function UsersPage() {
  const [members, invitations, session] = await Promise.all([
    getMembers(),
    getInvitations(),
    getServerSession()
  ]);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto animate-fade-in">
      <TeamManagementDashboard 
        initialMembers={members || []} 
        initialInvitations={invitations || []} 
        currentUserEmail={session?.user?.email || ''}
      />
    </div>
  );
}
