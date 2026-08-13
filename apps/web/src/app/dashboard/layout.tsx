import type { Metadata } from 'next';
import { DashboardLayout as GlobalDashboardLayout } from '@/components/layout/DashboardLayout';

export const metadata: Metadata = {
  title: 'مساحة التشغيل | AMOS',
  description: 'مساحة AMOS لإدارة عمليات التجارة والطلبات والتجهيز والشحن.',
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
