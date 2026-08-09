'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MembersTable } from './MembersTable';
import { InvitationsTable } from './InvitationsTable';
import { InviteUserModal } from './InviteUserModal';
import { iamApi } from '../../lib/api/iam';
import type { TeamMember, TenantInvitation } from '../../lib/api/iam';
import { Users, Mail } from 'lucide-react';

interface TeamManagementDashboardProps {
  initialMembers: TeamMember[];
  initialInvitations: TenantInvitation[];
  currentUserEmail: string;
}

export function TeamManagementDashboard({ initialMembers, initialInvitations, currentUserEmail }: TeamManagementDashboardProps) {
  const [activeTab, setActiveTab] = useState<'members' | 'invitations'>('members');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [invitations, setInvitations] = useState<TenantInvitation[]>(initialInvitations);
  
  // Basic predefined AMOS roles (These can be fetched dynamically if roles are dynamic)
  // Hardcoding for MVP based on existing architecture
  const availableRoles = [
    { id: '2', name: 'MANAGER' },
    { id: '3', name: 'AGENT' },
  ]; // In a real system, fetch these from /iam/roles

  const refreshMembers = useCallback(async () => {
    try {
      const data = await iamApi.getMembers();
      setMembers(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const refreshInvitations = useCallback(async () => {
    try {
      const data = await iamApi.getInvitations();
      setInvitations(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Team Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your store&apos;s team members and control their access permissions.
          </p>
        </div>
        <button
          onClick={() => setIsInviteModalOpen(true)}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all shadow-sm flex items-center gap-2"
        >
          <Mail className="w-4 h-4" />
          Invite Member
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 px-6 flex space-x-6">
          <button
            onClick={() => setActiveTab('members')}
            className={`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'members'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Users className="w-4 h-4" />
            Active Members ({members.length})
          </button>
          <button
            onClick={() => setActiveTab('invitations')}
            className={`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'invitations'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Mail className="w-4 h-4" />
            Pending Invitations ({invitations.filter(i => i.status === 'PENDING').length})
          </button>
        </div>

        <div className="p-0">
          {activeTab === 'members' ? (
            <MembersTable members={members} onRefresh={refreshMembers} currentUserEmail={currentUserEmail} />
          ) : (
            <InvitationsTable invitations={invitations} onRefresh={refreshInvitations} />
          )}
        </div>
      </div>

      {isInviteModalOpen && (
        <InviteUserModal
          availableRoles={availableRoles}
          onClose={() => setIsInviteModalOpen(false)}
          onSuccess={() => {
            setIsInviteModalOpen(false);
            refreshInvitations();
            setActiveTab('invitations');
          }}
        />
      )}
    </div>
  );
}
