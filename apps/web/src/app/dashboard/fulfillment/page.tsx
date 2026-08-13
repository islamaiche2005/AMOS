import type { Metadata } from 'next';
import { FulfillmentOperations } from '@/components/operations/FulfillmentOperations';

export const metadata: Metadata = { title: 'المخزون والتجهيز' };

export default function FulfillmentPage() {
  return <FulfillmentOperations />;
}
