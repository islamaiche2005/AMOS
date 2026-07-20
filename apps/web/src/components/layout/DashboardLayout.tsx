'use client';

import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="antialiased bg-gray-50 h-screen overflow-hidden">
      <TopNav onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />

      {/* Sidebar logic for mobile responsiveness */}
      <div
        className={`fixed inset-0 z-30 bg-gray-900/50 lg:hidden ${
          isSidebarOpen ? 'block' : 'hidden'
        }`}
        onClick={() => setIsSidebarOpen(false)}
      />
      
      <div
        className={`fixed top-0 left-0 z-40 transition-transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <Sidebar />
      </div>

      <main 
        className="h-full overflow-y-auto"
        style={{
          paddingTop: DESIGN_SYSTEM.layout.topNavHeight,
          // lg screen margin left
        }}
      >
        <div className="lg:pl-64 h-full">
          {children}
        </div>
      </main>
    </div>
  );
}
