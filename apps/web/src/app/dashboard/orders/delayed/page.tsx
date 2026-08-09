import { Metadata } from 'next';
import { communicationServerApi } from '../../../../lib/api/communication-server';
import { DelayedOrdersTable } from '../../../../components/communication/DelayedOrdersTable';

export const metadata: Metadata = {
  title: 'Delayed Orders | AMOS',
  description: 'Manage delayed shipments and communicate with customers',
};

export default async function DelayedOrdersPage() {
  const [delayedOrdersRes, templates] = await Promise.all([
    communicationServerApi.getDelayedOrders(100, 0).catch(() => ({ items: [], total: 0 })),
    communicationServerApi.getTemplates().catch(() => [])
  ]);

  const whatsappTemplates = templates.filter((t: any) => t.code.startsWith('whatsapp'));

  return (
    <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Customer Communication Center</h1>
        <p className="text-gray-500">
          Identify delayed orders and contact customers via WhatsApp.
        </p>
      </div>

      <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-md">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-800">How this works</h3>
            <div className="mt-2 text-sm text-blue-700">
              <p>
                Orders are automatically flagged as delayed based on your Store Settings SLA configuration. 
                Selecting a template and clicking WhatsApp will generate a personalized message and open WhatsApp Web.
              </p>
            </div>
          </div>
        </div>
      </div>

      <DelayedOrdersTable 
        initialOrders={delayedOrdersRes.items} 
        templates={whatsappTemplates} 
      />
    </div>
  );
}
