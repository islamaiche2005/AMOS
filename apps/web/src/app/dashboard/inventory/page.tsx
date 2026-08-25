import type { Metadata } from 'next';
import { InventoryOperations } from '@/components/operations/InventoryOperations';

export const metadata: Metadata = { title: 'المخزون' };

export default function InventoryPage() {
  return <InventoryOperations />;
}
