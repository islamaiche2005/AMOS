'use client';

import React, { CSSProperties, createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface SidebarContextType {
  isMobileOpen: boolean;
  isCollapsed: boolean;
  toggleMobile: () => void;
  closeMobile: () => void;
  toggleCollapsed: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    setIsCollapsed(localStorage.getItem('amos:dashboard-sidebar-collapsed') === 'true');
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((current) => {
      const next = !current;
      localStorage.setItem('amos:dashboard-sidebar-collapsed', String(next));
      return next;
    });
  };

  return (
    <SidebarContext.Provider
      value={{
        isMobileOpen,
        isCollapsed,
        toggleMobile: () => setIsMobileOpen((current) => !current),
        closeMobile: () => setIsMobileOpen(false),
        toggleCollapsed,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used within SidebarProvider');
  return context;
}

export function MobileOverlay() {
  const { isMobileOpen, closeMobile } = useSidebar();
  return (
    <button
      type="button"
      aria-label="إغلاق قائمة التنقل"
      className={`fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden ${isMobileOpen ? 'block' : 'hidden'}`}
      onClick={closeMobile}
    />
  );
}

export function SidebarWrapper({ children }: { children: ReactNode }) {
  const { isMobileOpen, isCollapsed } = useSidebar();
  return (
    <div
      className="amos-sidebar-wrapper"
      data-open={isMobileOpen}
      data-collapsed={isCollapsed}
    >
      {children}
    </div>
  );
}

export function DashboardWorkspace({ children }: { children: ReactNode }) {
  const { isCollapsed } = useSidebar();
  const style = {
    '--amos-sidebar-offset': isCollapsed
      ? DESIGN_SYSTEM.layout.sidebarCollapsedWidth
      : DESIGN_SYSTEM.layout.sidebarWidth,
  } as CSSProperties;

  return (
    <div className="amos-dashboard-workspace" style={style}>
      {children}
    </div>
  );
}
