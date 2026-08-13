import type { Metadata } from 'next';
import { ShippingOperations } from '@/components/operations/ShippingOperations';

export const metadata: Metadata = { title: 'عمليات الشحن' };

export default function ShippingPage() {
  return <ShippingOperations />;
}
