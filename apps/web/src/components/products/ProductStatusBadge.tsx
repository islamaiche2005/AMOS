import React from 'react';

export function ProductStatusBadge({ status }: { status: string }) {
  let color = 'bg-gray-100 text-gray-800';
  
  switch (status) {
    case 'ACTIVE':
      color = 'bg-green-100 text-green-800';
      break;
    case 'DRAFT':
      color = 'bg-yellow-100 text-yellow-800';
      break;
    case 'ARCHIVED':
      color = 'bg-red-100 text-red-800';
      break;
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>
      {status}
    </span>
  );
}
