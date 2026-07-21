import type { Metadata } from 'next';
import { DashboardLayout as GlobalDashboardLayout } from '@/components/layout/DashboardLayout';

export const metadata: Metadata = {
  title: 'AMOS Admin Dashboard',
  description: 'AMOS Admin Dashboard Foundation',
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <GlobalDashboardLayout>
      {children}
    </GlobalDashboardLayout>
  );
}
