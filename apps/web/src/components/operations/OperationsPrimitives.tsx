'use client';

import { ReactNode } from 'react';
import { AlertTriangle, Building2, CheckCircle2, CircleSlash2, LockKeyhole, RefreshCw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SafeApiError } from '@/lib/safe-api-error';

export function OperationsPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('amos-operations-page', className)}>{children}</div>;
}

export function OperationsHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-[rgb(var(--amos-border))] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-400">{eyebrow}</p>
        <h1 className="amos-heading mt-2 text-xl font-black tracking-tight sm:text-2xl">{title}</h1>
        <p className="amos-muted mt-1.5 text-sm leading-6">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

const statusLabel: Record<string, string> = {
  PENDING: 'قيد الانتظار',
  PENDING_CONFIRMATION: 'بانتظار التأكيد',
  NOT_REQUIRED: 'لا يحتاج تأكيدًا',
  ATTEMPTING: 'جارٍ التواصل',
  CONFIRMED: 'مؤكد',
  REJECTED: 'مرفوض',
  EXPIRED: 'منتهي',
  PROCESSING: 'قيد المعالجة',
  UNALLOCATED: 'غير مخصص',
  RESERVED: 'محجوز',
  PICKING: 'قيد الالتقاط',
  PACKED: 'معبأ',
  READY: 'جاهز للشحن',
  RELEASED: 'محرر',
  CANCELLED: 'ملغى',
  SHIPPED: 'تم الشحن',
  IN_TRANSIT: 'في الطريق',
  DELIVERED: 'تم التسليم',
  RETURNED: 'مرتجع',
  REQUESTED: 'مطلوب',
  RECEIVED: 'تم الاستلام',
  INSPECTED: 'تم الفحص',
  RESTOCKED: 'أعيد للمخزون',
  DAMAGED: 'تالف',
  CLOSED: 'مغلق',
  RESTOCK: 'قابل للبيع',
  HEALTHY: 'رصيد سليم',
  LOW_STOCK: 'مخزون منخفض',
  OUT_OF_STOCK: 'نفد المخزون',
  NO_ANSWER: 'لا إجابة',
  BUSY: 'مشغول',
  UNREACHABLE: 'متعذر الوصول',
  CALLBACK_REQUESTED: 'طلب معاودة الاتصال',
  ANSWERED: 'تم الرد',
  ACTIVE: 'نشط',
  INACTIVE: 'غير نشط',
};

function statusTone(status: string) {
  if (['CONFIRMED', 'READY', 'DELIVERED', 'ANSWERED', 'HEALTHY', 'RESTOCK', 'RESTOCKED', 'CLOSED', 'ACTIVE'].includes(status)) return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  if (['REJECTED', 'CANCELLED', 'EXPIRED', 'RETURNED', 'UNREACHABLE', 'DAMAGED', 'OUT_OF_STOCK', 'INACTIVE'].includes(status)) return 'border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300';
  if (['PENDING', 'PENDING_CONFIRMATION', 'ATTEMPTING', 'PICKING', 'PACKED', 'BUSY', 'CALLBACK_REQUESTED', 'LOW_STOCK', 'REQUESTED', 'RECEIVED', 'INSPECTED'].includes(status)) return 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300';
  return 'border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] text-[rgb(var(--amos-foreground-muted))]';
}

export function StatusPill({ status }: { status?: string | null }) {
  if (!status) return <span className="text-xs text-surface-600">غير متاح</span>;
  return (
    <span className={cn('inline-flex items-center border px-2 py-1 text-[11px] font-bold', statusTone(status))}>
      {statusLabel[status] ?? status.split('_').join(' ')}
    </span>
  );
}

export function ScopeChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface))] px-3 text-[11px] font-bold text-[rgb(var(--amos-foreground-muted))]">
      <Building2 className="h-3.5 w-3.5 text-brand-400" /> {children}
    </span>
  );
}

export function MetricTile({
  label,
  value,
  detail,
  icon,
  tone = 'default',
  unavailable = false,
}: {
  label: string;
  value?: number | string;
  detail: string;
  icon: ReactNode;
  tone?: 'default' | 'attention' | 'success';
  unavailable?: boolean;
}) {
  const toneClass = tone === 'attention'
    ? 'text-amber-300 bg-amber-500/10 border-amber-500/20'
    : tone === 'success'
      ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
      : 'text-brand-700 dark:text-brand-300 bg-brand-500/10 border-brand-500/20';
  return (
    <article className="amos-panel min-h-32 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-surface-400">{label}</p>
          <p className={cn('font-data mt-3 text-2xl font-black tracking-tight', unavailable ? 'amos-muted' : 'amos-heading')}>
            {unavailable ? '—' : value}
          </p>
        </div>
        <span className={cn('grid h-8 w-8 place-items-center border', toneClass)}>{icon}</span>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-surface-500">{detail}</p>
    </article>
  );
}

export function StoreRequiredState() {
  return (
    <EmptyState
      title="حدد متجرًا للمتابعة"
      description="اختر متجرًا من شريط الأوامر. لا تختار AMOS متجرًا افتراضيًا نيابةً عنك."
      icon={<Building2 className="h-7 w-7 text-brand-400" />}
      className="amos-panel min-h-72 border-solid"
    />
  );
}

export function PermissionDeniedState() {
  return (
    <EmptyState
      title="الوصول غير مسموح"
      description="يتطلب هذا القسم صلاحية تشغيلية إضافية. اطلب من مسؤول المساحة مراجعة دورك."
      icon={<LockKeyhole className="h-7 w-7 text-red-300" />}
      className="min-h-72 border-red-500/20 bg-red-500/5"
    />
  );
}

export function OperationalErrorState({ error, onRetry }: { error: SafeApiError; onRetry: () => void }) {
  if (error.kind === 'permission') return <PermissionDeniedState />;
  return <ErrorState title={error.title} message={error.message} onRetry={onRetry} className="min-h-72" />;
}

export function UnavailableState({ title, description, contract }: { title: string; description: string; contract?: string }) {
  return (
    <div className="amos-panel flex min-h-72 flex-col items-center justify-center px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center border border-amber-500/20 bg-amber-500/10 text-amber-300">
        <CircleSlash2 className="h-6 w-6" />
      </span>
      <h2 className="amos-heading mt-4 text-base font-black">{title}</h2>
      <p className="amos-muted mt-2 max-w-xl text-sm leading-6">{description}</p>
      {contract && <code className="font-data mt-5 border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-input))] px-3 py-2 text-xs text-[rgb(var(--amos-foreground))]">{contract}</code>}
    </div>
  );
}

export function OperationsDrawer({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-surface-950/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="إغلاق التفاصيل" />
      <aside className="relative h-full w-full max-w-2xl overflow-y-auto border-s border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface))] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface))] p-5 backdrop-blur">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">تفاصيل تشغيلية</p>
            <h2 className="amos-heading mt-1 text-lg font-black">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-surface-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="amos-icon-button h-9 w-9" aria-label="إغلاق">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </aside>
    </div>
  );
}

export function InlineNotice({ children, tone = 'warning' }: { children: ReactNode; tone?: 'warning' | 'neutral' | 'success' }) {
  const classes = tone === 'warning'
    ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
    : tone === 'success'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
      : 'border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] text-[rgb(var(--amos-text-muted))]';
  return (
    <div className={cn('flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-5', classes)}>
      {tone === 'success' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />} {children}
    </div>
  );
}

export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="amos-button-secondary h-9 px-3 text-xs">
      <RefreshCw className="h-3.5 w-3.5" /> تحديث
    </button>
  );
}
