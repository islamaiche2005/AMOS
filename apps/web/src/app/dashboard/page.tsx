import type { Metadata } from 'next';
import { OperationsHome } from '@/components/operations/OperationsHome';

export const metadata: Metadata = {
  title: 'لوحة التشغيل',
};

export default function DashboardPage() {
  return <OperationsHome />;
}
