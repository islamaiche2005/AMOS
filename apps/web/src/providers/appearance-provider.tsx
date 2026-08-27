'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Appearance = 'light' | 'dark';

interface AppearanceContextValue {
  appearance: Appearance;
  toggleAppearance: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | undefined>(undefined);
const STORAGE_KEY = 'amos:appearance';

function applyAppearance(appearance: Appearance) {
  document.documentElement.classList.toggle('dark', appearance === 'dark');
  document.documentElement.dataset.appearance = appearance;
  document.documentElement.style.colorScheme = appearance;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState<Appearance>('dark');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const initial = saved === 'light' || saved === 'dark'
      ? saved
      : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    setAppearance(initial);
    applyAppearance(initial);
  }, []);

  const toggleAppearance = useCallback(() => {
    setAppearance((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(STORAGE_KEY, next);
      applyAppearance(next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ appearance, toggleAppearance }), [appearance, toggleAppearance]);
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error('useAppearance must be used within AppearanceProvider');
  return context;
}
