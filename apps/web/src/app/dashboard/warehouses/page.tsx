import type { Metadata } from 'next';
import { WarehouseOperations } from '@/components/operations/WarehouseOperations';

export const metadata: Metadata = { title: 'المستودعات' };

export default function WarehousesPage() {
  return <WarehouseOperations />;
}
