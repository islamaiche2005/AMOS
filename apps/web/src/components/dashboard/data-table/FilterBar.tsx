import React from 'react';
import { Filter } from 'lucide-react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface FilterOption {
  label: string;
  value: string;
}

interface FilterBarProps {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

export function FilterBar({ label, options, value, onChange }: FilterBarProps) {
  return (
    <div className="flex items-center space-x-2">
      <Filter className={`w-4 h-4 ${DESIGN_SYSTEM.colors.muted}`} />
      <span className={`text-sm ${DESIGN_SYSTEM.colors.muted}`}>{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`bg-white border ${DESIGN_SYSTEM.colors.border} text-gray-900 text-sm rounded-md focus:ring-blue-500 focus:border-blue-500 block p-2`}
      >
        <option value="">All</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
