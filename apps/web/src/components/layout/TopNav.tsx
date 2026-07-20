'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Bell, Menu, Keyboard } from 'lucide-react';
import { DESIGN_SYSTEM } from '@/lib/design-system';

interface TopNavProps {
  onMenuToggle?: () => void;
}

export function TopNav({ onMenuToggle }: TopNavProps) {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  return (
    <nav className={`fixed top-0 z-30 w-full bg-white border-b ${DESIGN_SYSTEM.colors.border}`} style={{ height: DESIGN_SYSTEM.layout.topNavHeight }}>
      <div className="flex items-center justify-between h-full px-4 lg:px-6">
        
        {/* Left Side: Mobile Menu & Breadcrumbs */}
        <div className="flex items-center justify-start">
          <button
            onClick={onMenuToggle}
            className="p-2 mr-2 text-gray-600 rounded-lg cursor-pointer lg:hidden hover:text-gray-900 hover:bg-gray-100 focus:bg-gray-100 focus:ring-2 focus:ring-gray-100"
          >
            <Menu className="w-6 h-6" />
            <span className="sr-only">Toggle sidebar</span>
          </button>

          {/* Breadcrumbs */}
          <nav className="flex" aria-label="Breadcrumb">
            <ol className="inline-flex items-center space-x-1 md:space-x-3">
              <li className="inline-flex items-center">
                <a href="/" className="inline-flex items-center text-sm font-medium text-gray-700 hover:text-blue-600">
                  Home
                </a>
              </li>
              {segments.map((segment, index) => {
                const isLast = index === segments.length - 1;
                const capitalized = segment.charAt(0).toUpperCase() + segment.slice(1);
                return (
                  <li key={index}>
                    <div className="flex items-center">
                      <span className="text-gray-400 mx-1">/</span>
                      <span className={`ml-1 text-sm font-medium ${isLast ? 'text-gray-500' : 'text-gray-700 hover:text-blue-600'}`}>
                        {capitalized}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>

        {/* Right Side: Notifications & Actions */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            className="p-2 text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 focus:ring-4 focus:ring-gray-300"
            title="Keyboard Shortcuts (Ctrl+K)"
          >
            <Keyboard className="w-5 h-5" />
          </button>
          
          <button
            type="button"
            className="p-2 text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 focus:ring-4 focus:ring-gray-300 relative"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 flex w-2 h-2">
              <span className="absolute inline-flex w-full h-full bg-red-400 rounded-full opacity-75 animate-ping"></span>
              <span className="relative inline-flex w-2 h-2 bg-red-500 rounded-full"></span>
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
