import React from 'react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, description, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between w-full">
      <div className="flex flex-col space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {description && (
          <p className={DESIGN_SYSTEM.colors.muted}>{description}</p>
        )}
      </div>
      {action && (
        <div className="mt-4 sm:mt-0 flex items-center space-x-2">
          {action}
        </div>
      )}
    </div>
  );
}
