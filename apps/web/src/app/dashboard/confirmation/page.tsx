import type { Metadata } from 'next';
import { ConfirmationOperations } from '@/components/operations/ConfirmationOperations';

export const metadata: Metadata = { title: 'مركز التأكيد' };

export default function ConfirmationPage() {
  return <ConfirmationOperations />;
}
