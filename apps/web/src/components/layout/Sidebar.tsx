'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DESIGN_SYSTEM, NAVIGATION_LINKS } from '@/lib/design-system';

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className={`fixed top-0 left-0 z-40 h-screen bg-white border-r ${DESIGN_SYSTEM.colors.border}`} style={{ width: DESIGN_SYSTEM.layout.sidebarWidth }}>
      <div className="flex flex-col h-full py-4 overflow-y-auto bg-white">
        <div className="px-6 mb-6">
          <Link href="/" className="flex items-center">
            <span className="self-center text-xl font-bold whitespace-nowrap text-gray-900">
              AMOS Admin
            </span>
          </Link>
        </div>
        
        <ul className="space-y-1 px-3 flex-1 font-medium">
          {NAVIGATION_LINKS.map((link) => {
            const isActive = link.href === '/dashboard' 
              ? pathname === link.href 
              : pathname.startsWith(link.href);
            return (
              <li key={link.name}>
                <Link
                  href={link.href}
                  className={`flex items-center p-2 rounded-lg group ${DESIGN_SYSTEM.transitions.default} ${
                    isActive
                      ? 'bg-gray-100 text-blue-600'
                      : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <link.icon
                    className={`w-5 h-5 transition duration-75 ${
                      isActive ? 'text-blue-600' : 'text-gray-400 group-hover:text-gray-900'
                    }`}
                  />
                  <span className="ml-3">{link.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        
        {/* User Profile / Tenant Branding Placeholder */}
        <div className={`mt-auto pt-4 px-3 border-t ${DESIGN_SYSTEM.colors.border}`}>
          <div className="flex items-center p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-semibold text-gray-600">
              AD
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-900">Admin User</p>
              <p className="text-xs text-gray-500">admin@amos.com</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
