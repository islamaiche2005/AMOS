import type { Metadata } from 'next';
import { ReturnsOperations } from '@/components/operations/ReturnsOperations';

export const metadata: Metadata = { title: 'المرتجعات' };

export default function ReturnsPage() {
  return <ReturnsOperations />;
}
