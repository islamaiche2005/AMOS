import { PixelsManager } from '@/components/marketing/PixelsManager';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Pixel Management - AMOS',
};

export default function PixelsPage() {
  return (
    <div className="flex flex-col space-y-6 p-8 pt-6">
      <div className="flex items-center space-x-4">
        <Link href="/dashboard/marketing">
          <button className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 w-10">
            <ArrowLeft className="h-4 w-4" />
          </button>
        </Link>
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Pixel Management</h2>
          <p className="text-muted-foreground">Configure and manage tracking pixels for your store.</p>
        </div>
      </div>

      <PixelsManager />
    </div>
  );
}
