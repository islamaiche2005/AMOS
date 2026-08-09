'use client';

import React from 'react';
import type { TenantInvitation } from '../../lib/api/iam';
import { iamApi } from '../../lib/api/iam';

interface InvitationsTableProps {
  invitations: TenantInvitation[];
  onRefresh: () => void;
}

export function InvitationsTable({ invitations, onRefresh }: InvitationsTableProps) {
  
  const handleRevoke = async (id: string, email: string) => {
    if (!window.confirm(`Are you sure you want to revoke the invitation for ${email}?`)) {
      return;
    }
    
    try {
      await iamApi.revokeInvitation(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to revoke invitation');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">Pending</span>;
      case 'ACCEPTED':
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">Accepted</span>;
      case 'REVOKED':
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">Revoked</span>;
      case 'EXPIRED':
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">Expired</span>;
      default:
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  if (invitations.length === 0) {
    return (
      <div className="py-12 text-center text-gray-500 bg-gray-50 rounded-lg border border-gray-100">
        No pending invitations.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left text-gray-500">
        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
          <tr>
            <th scope="col" className="px-6 py-4 font-semibold">Email</th>
            <th scope="col" className="px-6 py-4 font-semibold">Role</th>
            <th scope="col" className="px-6 py-4 font-semibold">Status</th>
            <th scope="col" className="px-6 py-4 font-semibold">Sent At</th>
            <th scope="col" className="px-6 py-4 font-semibold text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {invitations.map((invite) => {
            return (
              <tr key={invite.id} className="bg-white border-b hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{invite.email}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {invite.role?.name || 'Member'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {getStatusBadge(invite.status)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(invite.createdAt).toLocaleDateString()}
                  <div className="text-xs text-gray-400">by {invite.invitedBy?.firstName || invite.invitedBy?.email}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {invite.status === 'PENDING' && (
                    <button
                      onClick={() => handleRevoke(invite.id, invite.email)}
                      className="text-red-600 hover:text-red-900 focus:outline-none focus:underline transition-all"
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
