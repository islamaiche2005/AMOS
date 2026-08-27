'use client';

import React from 'react';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { DashboardWorkspace, SidebarProvider, MobileOverlay, SidebarWrapper } from './SidebarContext';
import { StoreProvider, useStoreContext } from './StoreContext';

function ScopedDashboard({ children }: { children: React.ReactNode }) {
  const { selectedStoreId } = useStoreContext();
  return (
    <div className="amos-app-shell min-h-screen antialiased">
      <MobileOverlay />
      <SidebarWrapper><Sidebar /></SidebarWrapper>
      <DashboardWorkspace>
        <TopNav />
        <main key={selectedStoreId ?? 'no-store'} className="min-h-[calc(100vh-68px)] overflow-x-hidden">{children}</main>
      </DashboardWorkspace>
    </div>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <SidebarProvider><StoreProvider><ScopedDashboard>{children}</ScopedDashboard></StoreProvider></SidebarProvider>;
}
