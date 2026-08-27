'use client';

import Link from 'next/link';
import { ArrowUpLeft, Building2, Check, ExternalLink, PackagePlus, Palette, ShoppingBag, type LucideIcon } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { useStoreContext } from '@/components/layout/StoreContext';

export function MerchantZeroStoreState() {
  const { openCreateStore } = useStoreContext();
  return (
    <EmptyState
      title="لا يوجد لديك متجر بعد"
      description="أنشئ متجرًا داخل مساحة العمل الحالية. لن ينشئ AMOS متجرًا أو منتجات وهمية نيابةً عنك."
      icon={<Building2 className="h-7 w-7 text-brand-500" />}
      primaryAction={{ label: 'إنشاء متجر', onClick: openCreateStore }}
      className="amos-panel min-h-72 border-solid"
    />
  );
}

export function MerchantOnboarding({ storeId, storeName, totalOrders }: { storeId: string; storeName: string; totalOrders: number }) {
  const steps: Array<{ label: string; detail: string; icon: LucideIcon; done?: boolean; href?: string; cta?: string; external?: boolean; disabled?: boolean }> = [
    { label: 'المتجر', detail: storeName, done: true, icon: Building2 },
    { label: 'المنتجات', detail: 'إدارة المنتجات موجودة، لكن إنشاء المنتج ما زال يعتمد مسار متجر قديمًا؛ أُوقف هذا الاختصار حتى P1-16.', cta: 'أضف أول منتج', disabled: true, icon: PackagePlus },
    { label: 'تصميم المتجر', detail: 'خصص الألوان والمقاطع الآمنة.', href: '/dashboard/storefront-theme', cta: 'خصص واجهة المتجر', icon: Palette },
    { label: 'المعاينة', detail: 'راجع تجربة العميل المنشورة.', href: `/store/${storeId}`, cta: 'افتح المتجر', external: true, icon: ExternalLink },
    { label: 'الطلب الأول', detail: totalOrders > 0 ? 'وصل طلب حقيقي إلى هذا المتجر.' : 'الدفع في الواجهة العامة سينشئ أول طلب حقيقي.', done: totalOrders > 0, icon: ShoppingBag },
  ];

  return (
    <section className="amos-panel p-4 sm:p-5" aria-labelledby="merchant-onboarding-title">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Merchant launch</p><h2 id="merchant-onboarding-title" className="amos-heading mt-1 text-base font-black">انطلق بمتجرك</h2></div>
        <p className="amos-muted text-xs">الخطوات مرتبطة بالمتجر المحدد فقط، ولا تفترض اكتمالًا غير مثبت.</p>
      </div>
      <ol className="mt-4 grid gap-2 md:grid-cols-5">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const content = <>
            <span className="flex items-center justify-between gap-2"><span className="grid h-8 w-8 place-items-center border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))]"><Icon className="h-4 w-4" /></span>{step.done && <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}</span>
            <span className="amos-heading mt-3 block text-sm font-black">{index + 1}. {step.label}</span>
            <span className="amos-muted mt-1 block text-xs leading-5">{step.detail}</span>
            {step.cta && <span className={step.disabled ? 'amos-muted mt-3 inline-flex items-center gap-1 text-xs font-black' : 'mt-3 inline-flex items-center gap-1 text-xs font-black text-brand-600 dark:text-brand-300'}>{step.cta}{step.disabled ? <span aria-hidden="true">· قريبًا</span> : <ArrowUpLeft className="h-3.5 w-3.5" />}</span>}
          </>;
          return <li key={step.label}>{step.href ? <Link href={step.href} target={step.external ? '_blank' : undefined} className="block h-full border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-3 transition hover:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">{content}</Link> : <div className="h-full border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-3">{content}</div>}</li>;
        })}
      </ol>
    </section>
  );
}
