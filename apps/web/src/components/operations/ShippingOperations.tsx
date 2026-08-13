'use client';

import { LoadingState } from '@/components/ui/LoadingState';
import { useStoreContext } from '@/components/layout/StoreContext';
import {
  OperationsHeader,
  OperationsPage,
  OperationalErrorState,
  PermissionDeniedState,
  ScopeChip,
  StoreRequiredState,
  UnavailableState,
} from './OperationsPrimitives';

export function ShippingOperations() {
  const { selectedStore, selectedStoreId, isLoading, isPermissionDenied, error, retry } = useStoreContext();

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="SHIPMENT CONTROL"
        title="عمليات الشحن"
        description="مساحة تسليم الطلبات الجاهزة إلى نطاق الشحن دون اتصال مباشر بأي شركة توصيل."
        actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined}
      />

      {isLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : error ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: error }} onRetry={retry} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <UnavailableState
          title="طابور الشحن غير متاح بعد"
          description="AMOS يوفّر حاليًا قراءة شحنة واحدة بواسطة orderId، لكنه لا يوفّر endpoint مجمّعًا ومحدود الصفحات ومقيدًا بالمتجر. لذلك لم تُستخدم بيانات شركات الشحن كبديل، ولم تُنشأ شحنات أو حالات وهمية."
          contract="GET /stores/:storeId/shipments?page=&limit=&status="
        />
      )}

      {selectedStoreId && !isLoading && !isPermissionDenied && !error && (
        <section className="grid gap-3 md:grid-cols-3" aria-label="متطلبات واجهة الشحن المؤجلة">
          {[
            ['نطاق القراءة', 'tenantId + storeId مع StoreAccessGuard وصفحات محدودة'],
            ['حقول الصف', 'مرجع الطلب، الجاهزية، حالة الشحنة، المزود، رقم التتبع'],
            ['الحدود', 'قراءة فقط؛ بلا أسرار أو payload مزود أو اتصال courier'],
          ].map(([title, detail]) => (
            <div key={title} className="amos-panel p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-surface-600">DEFERRED CONTRACT</p>
              <h2 className="mt-2 text-xs font-black text-white">{title}</h2>
              <p className="mt-2 text-xs leading-5 text-surface-500">{detail}</p>
            </div>
          ))}
        </section>
      )}
    </OperationsPage>
  );
}
