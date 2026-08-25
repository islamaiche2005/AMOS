import { redirect } from 'next/navigation';

export default function LegacyInventoryDetailsPage() {
  redirect('/dashboard/inventory');
}
