'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export function AnalyticsDateFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentRange = searchParams.get('range') || '30d';

  const ranges = [
    { value: 'today', label: 'اليوم' },
    { value: '7d', label: 'آخر 7 أيام' },
    { value: '30d', label: 'آخر 30 يوم' },
    { value: 'thisMonth', label: 'هذا الشهر' },
    { value: 'thisYear', label: 'هذه السنة' },
    { value: 'custom', label: 'مخصص' },
  ];

  const handleRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const params = new URLSearchParams(searchParams.toString());
    params.set('range', val);
    
    if (val !== 'custom') {
      params.delete('startDate');
      params.delete('endDate');
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const [customStart, setCustomStart] = useState(searchParams.get('startDate') || '');
  const [customEnd, setCustomEnd] = useState(searchParams.get('endDate') || '');

  const applyCustomDates = () => {
    if (customStart && customEnd) {
      const params = new URLSearchParams(searchParams.toString());
      params.set('range', 'custom');
      params.set('startDate', customStart);
      params.set('endDate', customEnd);
      router.push(`${pathname}?${params.toString()}`);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-center bg-white dark:bg-surface-900 p-3 rounded-lg border border-surface-100 dark:border-surface-800 shadow-sm">
      <div className="flex items-center gap-2">
        <label htmlFor="range" className="text-sm font-medium text-surface-600 dark:text-surface-300">
          الفترة:
        </label>
        <select
          id="range"
          value={currentRange}
          onChange={handleRangeChange}
          className="border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800 text-surface-900 dark:text-surface-50 text-sm rounded-md py-1.5 px-3 focus:ring-brand-500 focus:border-brand-500 outline-none"
        >
          {ranges.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {currentRange === 'custom' && (
        <div className="flex items-center gap-2 text-sm">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800 rounded-md px-2 py-1 outline-none focus:ring-brand-500"
          />
          <span className="text-surface-400">-</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800 rounded-md px-2 py-1 outline-none focus:ring-brand-500"
          />
          <button
            onClick={applyCustomDates}
            className="bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
          >
            تطبيق
          </button>
        </div>
      )}
    </div>
  );
}
