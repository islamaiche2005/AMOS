import React from 'react';
import { Filter } from 'lucide-react';

export function FilterBar() {
  return (
    <div className="flex items-center gap-2">
      <button className="inline-flex items-center gap-2 rounded-md border border-surface-300 bg-white px-3 py-2 text-sm font-medium text-surface-700 hover:bg-surface-50 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-200 dark:hover:bg-surface-700">
        <Filter className="h-4 w-4" />
        <span>تصفية</span>
      </button>
      {/* Additional UI placeholders for Status, Date range, etc. can go here */}
    </div>
  );
}
