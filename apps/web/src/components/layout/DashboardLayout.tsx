import React from 'react';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { DESIGN_SYSTEM } from '@/lib/design-system';
import { SidebarProvider, MobileOverlay, SidebarWrapper } from './SidebarContext';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

// Removed 'use client' - This is now a pure Server Component!
export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <SidebarProvider>
      <div className="antialiased bg-gray-50 dark:bg-surface-900 h-screen overflow-hidden">
        <TopNav />

        <MobileOverlay />
        
        <SidebarWrapper>
          <Sidebar />
        </SidebarWrapper>

        <main 
          className="h-full overflow-y-auto"
          style={{ paddingTop: DESIGN_SYSTEM.layout.topNavHeight }}
        >
          <div className="lg:pl-64 h-full">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
