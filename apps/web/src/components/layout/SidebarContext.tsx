'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface SidebarContextType {
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <SidebarContext.Provider value={{ isOpen, toggle: () => setIsOpen(!isOpen), close: () => setIsOpen(false) }}>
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
  const { isOpen, close } = useSidebar();
  return (
    <div
      className={`fixed inset-0 z-30 bg-gray-900/50 lg:hidden ${isOpen ? 'block' : 'hidden'}`}
      onClick={close}
    />
  );
}

export function SidebarWrapper({ children }: { children: ReactNode }) {
  const { isOpen } = useSidebar();
  return (
    <div
      className={`fixed top-0 left-0 z-40 transition-transform ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      {children}
    </div>
  );
}
