import { getServerApiClient } from '../../../../lib/server-auth';
import { getCustomersApi } from '../../../../lib/api/customers';
import { CustomerDetailsPanel } from '../../../../components/customers/CustomerDetailsPanel';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Customer Details | AMOS',
};

export default async function CustomerDetailsPage({
  params,
}: {
  params: { id: string };
}) {
  const serverClient = await getServerApiClient();
  const api = getCustomersApi(serverClient as any);
  const customer = await api.getCustomerById(params.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/customers"
          className="p-2 -ml-2 text-gray-400 hover:text-gray-600 transition-colors rounded-lg hover:bg-gray-100"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Customer Profile
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Detailed information and order history for {customer.firstName}.
          </p>
        </div>
      </div>

      <CustomerDetailsPanel customer={customer} />
    </div>
  );
}
