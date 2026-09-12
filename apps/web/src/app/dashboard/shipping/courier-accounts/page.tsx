import type { Metadata } from 'next';
import { CourierAccountsManager } from '@/components/shipping/CourierAccountsManager';

export const metadata: Metadata = { title: 'حسابات التوصيل' };

export default function CourierAccountsPage() {
  return <CourierAccountsManager />;
}
