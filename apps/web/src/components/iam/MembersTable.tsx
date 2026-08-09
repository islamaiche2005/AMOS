'use client';

import React from 'react';
import type { TeamMember } from '../../lib/api/iam';
import { iamApi } from '../../lib/api/iam';

interface MembersTableProps {
  members: TeamMember[];
  onRefresh: () => void;
  currentUserEmail: string;
}

export function MembersTable({ members, onRefresh, currentUserEmail }: MembersTableProps) {
  
  const handleRemove = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove ${name} from this tenant?`)) {
      return;
    }
    
    try {
      await iamApi.removeMember(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to remove member');
    }
  };

  if (members.length === 0) {
    return (
      <div className="py-12 text-center text-gray-500 bg-gray-50 rounded-lg border border-gray-100">
        No active members found.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left text-gray-500">
        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
          <tr>
            <th scope="col" className="px-6 py-4 font-semibold">User</th>
            <th scope="col" className="px-6 py-4 font-semibold">Role</th>
            <th scope="col" className="px-6 py-4 font-semibold">Joined At</th>
            <th scope="col" className="px-6 py-4 font-semibold text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const isMe = member.user.email === currentUserEmail;
            return (
              <tr key={member.id} className="bg-white border-b hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
                        {member.user.firstName?.[0] || member.user.email[0].toUpperCase()}
                      </div>
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">
                        {member.user.firstName} {member.user.lastName}
                        {isMe && <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">You</span>}
                      </div>
                      <div className="text-sm text-gray-500">{member.user.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    member.isOwner ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {member.role?.name || 'Member'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(member.joinedAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {!isMe && !member.isOwner && (
                    <button
                      onClick={() => handleRemove(member.id, member.user.firstName || member.user.email)}
                      className="text-red-600 hover:text-red-900 focus:outline-none focus:underline transition-all"
                    >
                      Remove Access
                    </button>
                  )}
                  {member.isOwner && !isMe && (
                    <span className="text-gray-400 text-xs italic">Protected Owner</span>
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
