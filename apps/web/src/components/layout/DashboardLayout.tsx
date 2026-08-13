import React from 'react';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { DashboardWorkspace, SidebarProvider, MobileOverlay, SidebarWrapper } from './SidebarContext';
import { StoreProvider } from './StoreContext';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <SidebarProvider>
      <StoreProvider>
        <div className="min-h-screen bg-surface-950 text-surface-100 antialiased">
          <MobileOverlay />
          <SidebarWrapper>
            <Sidebar />
          </SidebarWrapper>
          <DashboardWorkspace>
            <TopNav />
            <main className="min-h-[calc(100vh-68px)] overflow-x-hidden">
              {children}
            </main>
          </DashboardWorkspace>
        </div>
      </StoreProvider>
    </SidebarProvider>
  );
}
