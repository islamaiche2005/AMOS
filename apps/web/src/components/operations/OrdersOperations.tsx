'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Filter, ShoppingBag, UserRound } from 'lucide-react';
import Link from 'next/link';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useStoreContext } from '@/components/layout/StoreContext';
import { ordersApi } from '@/lib/api/orders';
import { SafeApiError, toSafeApiError } from '@/lib/safe-api-error';
import { OrderOperationalDetail, OrderResponseDto } from '@/types/orders';
import {
  OperationsDrawer,
  OperationalErrorState,
  OperationsHeader,
  OperationsPage,
  PermissionDeniedState,
  ScopeChip,
  StatusPill,
  StoreRequiredState,
} from './OperationsPrimitives';

const currencyFormatter = new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 });

export function OrdersOperations() {
  const { selectedStore, selectedStoreId, isLoading: isStoreLoading, isPermissionDenied, error: storeError, retry: retryStores } = useStoreContext();
  const [orders, setOrders] = useState<OrderResponseDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<SafeApiError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderOperationalDetail | null>(null);
  const [detailError, setDetailError] = useState<SafeApiError | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const scopedOrders = orders.filter((order) => order.storeId === selectedStoreId);
  const scopedDetail = detail?.order.storeId === selectedStoreId ? detail : null;

  useEffect(() => {
    setPage(1);
  }, [selectedStoreId, status]);

  useEffect(() => {
    setOrders([]);
    setTotalPages(1);
    setDetailId(null);
    setDetail(null);
    setDetailError(null);
  }, [selectedStoreId]);

  useEffect(() => {
    if (!selectedStoreId) {
      setOrders([]);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    ordersApi.getStoreOrders(selectedStoreId, { page, limit: 20, status: status || undefined })
      .then((response) => {
        if (!active) return;
        setOrders(response.items ?? []);
        setTotalPages(Math.max(response.meta?.totalPages ?? 1, 1));
      })
      .catch((requestError: unknown) => {
        if (active) setError(toSafeApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [page, refreshKey, selectedStoreId, status]);

  useEffect(() => {
    if (!selectedStoreId || !detailId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);
    ordersApi.getStoreOrderDetail(selectedStoreId, detailId)
      .then((response) => { if (active) setDetail(response); })
      .catch((requestError: unknown) => { if (active) setDetailError(toSafeApiError(requestError)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailId, selectedStoreId]);

  const columns = useMemo<ColumnDef<OrderResponseDto>[]>(() => [
    {
      id: 'orderNumber',
      header: 'الطلب',
      cell: (order) => <span className="font-data font-black text-brand-300">#{order.orderNumber}</span>,
      minWidth: '130px',
    },
    {
      id: 'customer',
      header: 'العميل',
      cell: (order) => <span className="font-semibold text-surface-100">{order.address?.customerName || [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ') || '—'}</span>,
      minWidth: '150px',
    },
    {
      id: 'phone',
      header: 'الهاتف',
      cell: (order) => <span dir="ltr" className="font-data inline-block text-surface-300">{order.address?.customerPhone || order.customer?.phonePrimary || '—'}</span>,
      minWidth: '140px',
    },
    {
      id: 'wilaya',
      header: 'الولاية',
      cell: (order) => order.address?.wilaya?.nameAr || order.address?.wilaya?.nameFr || order.address?.wilayaId || '—',
      minWidth: '120px',
    },
    {
      id: 'total',
      header: 'الإجمالي',
      cell: (order) => <span className="font-data whitespace-nowrap font-bold text-white">{order.currency === 'DZD' ? currencyFormatter.format(Number(order.total)) : `${Number(order.total).toLocaleString('ar-DZ')} ${order.currency}`}</span>,
      minWidth: '120px',
    },
    { id: 'status', header: 'حالة الطلب', cell: (order) => <StatusPill status={order.status} />, minWidth: '130px' },
    { id: 'confirmation', header: 'التأكيد', cell: (order) => <StatusPill status={order.confirmation?.status} />, minWidth: '130px' },
    { id: 'fulfillment', header: 'التجهيز', cell: (order) => <StatusPill status={order.fulfillment?.status} />, minWidth: '130px' },
    {
      id: 'createdAt',
      header: 'تاريخ الإنشاء',
      cell: (order) => <span className="whitespace-nowrap text-surface-500">{new Date(order.createdAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' })}</span>,
      minWidth: '150px',
    },
  ], []);

  return (
    <OperationsPage>
      <OperationsHeader
        eyebrow="ORDER LEDGER"
        title="الطلبات"
        description="قائمة تشغيلية محدودة ومفلترة بالخادم، مع حالات الطلب والتأكيد والتجهيز دون تحميل كامل البيانات."
        actions={selectedStore ? <ScopeChip>{selectedStore.name}</ScopeChip> : undefined}
      />

      {isStoreLoading ? <LoadingState mode="page" text="جاري تحميل نطاق المتاجر…" /> : isPermissionDenied ? <PermissionDeniedState /> : storeError ? <OperationalErrorState error={{ kind: 'network', title: 'تعذر تحميل المتاجر', message: storeError }} onRetry={retryStores} /> : !selectedStoreId ? <StoreRequiredState /> : (
        <>
          <div className="amos-panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-surface-400"><Filter className="h-4 w-4 text-brand-400" /> تصفية الخادم</div>
            <label className="flex items-center gap-2">
              <span className="text-xs text-surface-500">حالة الطلب</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)} className="amos-field min-w-44">
                <option value="">كل الحالات</option>
                <option value="PENDING">قيد الانتظار</option>
                <option value="CONFIRMED">مؤكد</option>
                <option value="PROCESSING">قيد المعالجة</option>
                <option value="SHIPPED">تم الشحن</option>
                <option value="DELIVERED">تم التسليم</option>
                <option value="CANCELLED">ملغى</option>
                <option value="RETURNED">مرتجع</option>
              </select>
            </label>
          </div>

          {error && scopedOrders.length === 0 ? <OperationalErrorState error={error} onRetry={() => setRefreshKey((current) => current + 1)} /> : (
            <DataTable
              data={scopedOrders}
              columns={columns}
              rowKey="id"
              isLoading={isLoading}
              serverPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              onRowClick={(order) => setDetailId(order.id)}
              emptyState={<EmptyState title="لا توجد طلبات" description="لا توجد طلبات مطابقة للمتجر والحالة المحددين." icon={<ShoppingBag className="h-7 w-7 text-surface-500" />} />}
              className="rounded-none shadow-none"
            />
          )}
        </>
      )}

      {detailId && (
        <OperationsDrawer
          title={scopedDetail ? `الطلب #${scopedDetail.order.reference}` : 'تفاصيل الطلب'}
          subtitle="بيانات تشغيلية آمنة ضمن المتجر المحدد"
          onClose={() => setDetailId(null)}
        >
          {detailLoading ? (
            <LoadingState text="جاري تحميل تفاصيل الطلب…" />
          ) : detailError ? (
            <OperationalErrorState
              error={detailError}
              onRetry={() => {
                const current = detailId;
                setDetailId(null);
                setTimeout(() => setDetailId(current), 0);
              }}
            />
          ) : scopedDetail ? (
            <OrderDetail detail={scopedDetail} />
          ) : null}
        </OperationsDrawer>
      )}
    </OperationsPage>
  );
}

function OrderDetail({ detail }: { detail: OrderOperationalDetail }) {
  const money = (value: number) => detail.order.currency === 'DZD'
    ? currencyFormatter.format(value)
    : `${value.toLocaleString('ar-DZ')} ${detail.order.currency}`;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailField label="حالة الطلب"><StatusPill status={detail.operational.commerceState} /></DetailField>
        <DetailField label="حالة التأكيد"><StatusPill status={detail.operational.confirmationState} /></DetailField>
        <DetailField label="حالة التجهيز"><StatusPill status={detail.operational.fulfillmentState} /></DetailField>
      </div>

      <section className="amos-panel p-4">
        <div className="flex items-center justify-between gap-3"><h3 className="text-xs font-black text-white">العميل والتوصيل</h3>{detail.customer.id && <Link href={`/dashboard/customers/${encodeURIComponent(detail.customer.id)}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-300 hover:text-brand-200"><UserRound className="h-3.5 w-3.5" /> ملف العميل</Link>}</div>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <DetailRow label="الاسم" value={detail.customer.name} />
          <DetailRow label="الهاتف" value={detail.customer.phone} dir="ltr" />
          <DetailRow label="الهاتف الثاني" value={detail.customer.secondaryPhone} dir="ltr" />
          <DetailRow label="الولاية" value={detail.delivery.wilaya?.nameAr || detail.delivery.wilaya?.nameFr} />
          <DetailRow label="البلدية" value={detail.delivery.commune} />
          <DetailRow label="نمط التوصيل" value={detail.delivery.mode === 'STOP_DESK' ? 'مكتب / Stop Desk' : detail.delivery.mode === 'HOME' ? 'توصيل منزلي' : null} />
          <div className="sm:col-span-2"><dt className="text-surface-600">العنوان</dt><dd className="mt-1 text-surface-200">{detail.delivery.address || '—'}</dd></div>
        </dl>
      </section>

      <section className="amos-panel overflow-hidden">
        <div className="border-b border-surface-800 px-4 py-3"><h3 className="text-xs font-black text-white">بنود الطلب</h3></div>
        <div className="divide-y divide-surface-800">
          {detail.items.map((line) => (
            <div key={line.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-surface-200">{line.productName}</p>
                <p className="font-data mt-1 text-[10px] text-surface-600">{line.sku || line.variantName || '—'}</p>
              </div>
              <div className="text-end">
                <p className="font-data text-surface-300">{line.quantity} × {money(line.unitPrice)}</p>
                <p className="font-data mt-1 font-black text-white">{money(line.lineTotal)}</p>
              </div>
            </div>
          ))}
        </div>
        <dl className="space-y-2 border-t border-surface-800 bg-surface-950/50 px-4 py-3 text-xs">
          <TotalRow label="المجموع الفرعي" value={money(detail.order.subtotal)} />
          <TotalRow label="الشحن" value={money(detail.order.shipping)} />
          <TotalRow label="الإجمالي" value={money(detail.order.total)} strong />
        </dl>
      </section>

      <section className="amos-panel p-4">
        <h3 className="text-xs font-black text-white">التشغيل والشحن</h3>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <DetailRow label="المستودع" value={detail.operational.warehouse?.name} />
          <DetailRow label="مزود الشحن" value={detail.shipment?.provider?.name || detail.shipment?.provider?.code} />
          <div><dt className="text-surface-600">حالة الشحنة</dt><dd className="mt-1"><StatusPill status={detail.shipment?.state} /></dd></div>
          <DetailRow label="رقم التتبع" value={detail.shipment?.trackingNumber} dir="ltr" />
        </dl>
      </section>

      <section className="amos-panel p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xs font-black text-white">المرتجعات</h3>
          <span className="font-data text-[11px] text-surface-500">{detail.returns.length}</span>
        </div>
        {detail.returns.length ? (
          <div className="mt-3 space-y-3">
            {detail.returns.map((orderReturn) => (
              <article key={orderReturn.id} className="border border-surface-800 bg-surface-950/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill status={orderReturn.state} />
                  <span className="text-[10px] text-surface-600">
                    {new Date(orderReturn.createdAt).toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
                <p className="mt-2 text-xs text-surface-400">{orderReturn.reason || 'لا يوجد سبب مسجل'}</p>
                <div className="mt-3 space-y-1.5">
                  {orderReturn.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 text-[11px]">
                      <span className="text-surface-300">{item.snapshot.productName}{item.snapshot.variantName ? ` · ${item.snapshot.variantName}` : ''}</span>
                      <span className="font-data text-surface-500">{item.quantity} · {item.disposition || 'قيد الفحص'}</span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-surface-600">لا توجد حالة مرتجع منظمة لهذا الطلب.</p>
        )}
      </section>
    </div>
  );
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="amos-panel p-3"><p className="text-[10px] text-surface-600">{label}</p><div className="mt-2 text-xs text-surface-200">{children}</div></div>;
}

function DetailRow({ label, value, dir }: { label: string; value?: string | null; dir?: 'ltr' | 'rtl' }) {
  return <div><dt className="text-surface-600">{label}</dt><dd dir={dir} className="mt-1 text-surface-200">{value || '—'}</dd></div>;
}

function TotalRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex items-center justify-between"><dt className="text-surface-500">{label}</dt><dd className={`font-data ${strong ? 'font-black text-white' : 'text-surface-300'}`}>{value}</dd></div>;
}
