import React from 'react';

export function ProductStatusBadge({ status }: { status: string }) {
  const copy: Record<string, { label: string; color: string }> = {
    ACTIVE: { label: 'ظاهر في المتجر', color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200' },
    DRAFT: { label: 'مسودة', color: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200' },
    ARCHIVED: { label: 'مؤرشف', color: 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200' },
  };
  const value = copy[status] ?? { label: status, color: 'border-[rgb(var(--amos-border))] text-[rgb(var(--amos-text-muted))]' };

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-black ${value.color}`}>
      {value.label}
    </span>
  );
}
