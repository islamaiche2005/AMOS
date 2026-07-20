'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface SearchBarProps {
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ placeholder = 'Search...', value, onChange }: SearchBarProps) {
  return (
    <div className="relative flex-1 max-w-sm">
      <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
        <Search className={`w-4 h-4 ${DESIGN_SYSTEM.colors.muted}`} />
      </div>
      <input
        type="text"
        className={`block w-full p-2 pl-10 text-sm bg-white border ${DESIGN_SYSTEM.colors.border} rounded-md focus:ring-blue-500 focus:border-blue-500`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
