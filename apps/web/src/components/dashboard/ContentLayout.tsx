import React from 'react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface ContentLayoutProps {
  children: React.ReactNode;
}

export function ContentLayout({ children }: ContentLayoutProps) {
  return (
    <div className={`flex flex-col w-full h-full ${DESIGN_SYSTEM.spacing.sectionGap}`}>
      {children}
    </div>
  );
}
