import React from 'react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface PageContainerProps {
  children: React.ReactNode;
}

export function PageContainer({ children }: PageContainerProps) {
  return (
    <div className={`w-full h-full flex flex-col ${DESIGN_SYSTEM.layout.contentPadding}`}>
      <div className={`w-full mx-auto ${DESIGN_SYSTEM.layout.containerMaxWidth}`}>
        {children}
      </div>
    </div>
  );
}
