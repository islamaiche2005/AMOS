import React from 'react';
import { getServerApiClient } from '../../../lib/server-auth';
import { getCustomersApi } from '../../../lib/api/customers';
import { CustomersTable } from '../../../components/customers/CustomersTable';

export const metadata = {
  title: 'Customers | AMOS',
};

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { page?: string; search?: string };
}) {
  const serverClient = await getServerApiClient();
  const api = getCustomersApi(serverClient as any);
  const page = searchParams.page ? parseInt(searchParams.page, 10) : 1;
  const search = searchParams.search || '';

  const initialData = await api.getCustomers({ page, limit: 10, search });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Customers</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your customer database and view their history.
          </p>
        </div>
      </div>

      <CustomersTable initialData={initialData} />
    </div>
  );
}
