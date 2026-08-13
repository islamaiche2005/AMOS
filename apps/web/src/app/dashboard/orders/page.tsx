import type { Metadata } from 'next';
import { OrdersOperations } from '@/components/operations/OrdersOperations';

export const metadata: Metadata = {
  title: 'الطلبات',
};

export default function OrdersPage() {
  return <OrdersOperations />;
}
