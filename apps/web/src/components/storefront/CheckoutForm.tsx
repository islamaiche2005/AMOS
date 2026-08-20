'use client';

import { FormEvent, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { storefrontApi, formatDzd } from '@/lib/storefront-api';
import { AlgeriaWilaya } from '@/types/storefront';
import { useStorefrontCart } from './StorefrontCartProvider';

function freshKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function CheckoutForm({ storeId, wilayas }: { storeId: string; wilayas: AlgeriaWilaya[] }) {
  const router = useRouter();
  const { ready, items, clear } = useStorefrontCart();
  const [mode, setMode] = useState<'HOME' | 'STOP_DESK'>('HOME');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef(freshKey());
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  const changed = () => {
    if (!submitting) idempotencyKey.current = freshKey();
    if (error) setError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!items.length || submitting) return;
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const receipt = await storefrontApi.checkout(storeId, idempotencyKey.current, {
        fullName: form.get('fullName'),
        phone: form.get('phone'),
        secondaryPhone: form.get('secondaryPhone') || undefined,
        email: form.get('email') || undefined,
        wilaya: form.get('wilaya'),
        commune: form.get('commune'),
        addressLine: form.get('addressLine'),
        landmark: form.get('landmark') || undefined,
        deliveryNotes: form.get('deliveryNotes') || undefined,
        deliveryMode: mode,
        couponCode: form.get('couponCode') || undefined,
        customerNote: form.get('customerNote') || undefined,
        items: items.map((item) => ({
          productId: item.productId,
          productVariantId: item.variantId,
          quantity: item.quantity,
        })),
      });
      sessionStorage.setItem(`amos:storefront-receipt:${storeId}`, JSON.stringify(receipt));
      clear();
      router.replace(`/store/${storeId}/success`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إتمام الطلب. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return <div className="storefront-empty">جارٍ تحميل الطلب…</div>;
  if (!items.length) {
    return <div className="storefront-empty"><p>السلة فارغة. أضف منتجًا قبل المتابعة.</p></div>;
  }

  return (
    <form onSubmit={submit} onChange={changed} className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <section className="storefront-form-section">
          <div className="storefront-step">01</div>
          <div><h1 className="text-2xl font-black text-stone-950">معلومات التواصل</h1><p className="mt-1 text-sm text-stone-500">سنستخدمها فقط لتأكيد هذا الطلب وتوصيله.</p></div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="storefront-label sm:col-span-2">الاسم الكامل<input name="fullName" required maxLength={120} className="storefront-input" autoComplete="name" /></label>
            <label className="storefront-label">رقم الهاتف<input name="phone" required maxLength={32} className="storefront-input" inputMode="tel" autoComplete="tel" placeholder="0555 00 00 00" /></label>
            <label className="storefront-label">هاتف ثانٍ (اختياري)<input name="secondaryPhone" maxLength={32} className="storefront-input" inputMode="tel" /></label>
            <label className="storefront-label sm:col-span-2">البريد الإلكتروني (اختياري)<input name="email" type="email" maxLength={254} className="storefront-input" autoComplete="email" /></label>
          </div>
        </section>

        <section className="storefront-form-section">
          <div className="storefront-step">02</div>
          <div><h2 className="text-2xl font-black text-stone-950">وجهة التوصيل</h2><p className="mt-1 text-sm text-stone-500">اختيار الولاية ونمط التوصيل إلزامي لحساب السعر.</p></div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="storefront-label">الولاية<select name="wilaya" required className="storefront-input"><option value="">اختر الولاية</option>{wilayas.map((wilaya) => <option key={wilaya.id} value={wilaya.codeString}>{wilaya.codeString} — {wilaya.nameAr} / {wilaya.nameFr}</option>)}</select></label>
            <label className="storefront-label">البلدية<input name="commune" required maxLength={120} className="storefront-input" /></label>
            <fieldset className="sm:col-span-2"><legend className="storefront-label">طريقة التوصيل</legend><div className="grid gap-3 sm:grid-cols-2">
              <label className={`storefront-mode ${mode === 'HOME' ? 'is-selected' : ''}`}><input type="radio" name="deliveryMode" value="HOME" checked={mode === 'HOME'} onChange={() => setMode('HOME')} /> <span><strong>إلى المنزل</strong><small>عنوان واضح ورقم هاتف متاح</small></span></label>
              <label className={`storefront-mode ${mode === 'STOP_DESK' ? 'is-selected' : ''}`}><input type="radio" name="deliveryMode" value="STOP_DESK" checked={mode === 'STOP_DESK'} onChange={() => setMode('STOP_DESK')} /> <span><strong>نقطة التوقف</strong><small>يُنسّق المكتب أثناء التأكيد</small></span></label>
            </div></fieldset>
            <label className="storefront-label sm:col-span-2">{mode === 'HOME' ? 'العنوان الكامل' : 'عنوان مرجعي للتنسيق'}<input name="addressLine" required maxLength={300} className="storefront-input" autoComplete="street-address" /></label>
            <label className="storefront-label sm:col-span-2">معلم قريب (اختياري)<input name="landmark" maxLength={160} className="storefront-input" /></label>
            <label className="storefront-label sm:col-span-2">تعليمات التوصيل (اختياري)<textarea name="deliveryNotes" maxLength={500} className="storefront-input min-h-24" /></label>
          </div>
        </section>
      </div>

      <aside className="storefront-summary-ticket h-fit lg:sticky lg:top-28">
        <h2 className="text-xl font-black">تأكيد الطلب</h2>
        <div className="mt-5 space-y-3 border-b border-dashed border-stone-300 pb-5">
          {items.map((item) => <div key={item.variantId} className="flex justify-between gap-4 text-sm"><span>{item.productName} × {item.quantity}</span><strong className="font-data whitespace-nowrap">{formatDzd(item.unitPrice * item.quantity)}</strong></div>)}
        </div>
        <div className="mt-5 flex justify-between"><span>مجموع المنتجات الإرشادي</span><strong className="font-data">{formatDzd(subtotal)}</strong></div>
        <div className="mt-3 flex justify-between text-stone-600"><span>التوصيل والخصم</span><span>يحسبهما الخادم</span></div>
        <label className="storefront-label mt-5">رمز الخصم (اختياري)<input name="couponCode" maxLength={64} className="storefront-input" /></label>
        <label className="storefront-label mt-4">ملاحظة للطلب (اختياري)<textarea name="customerNote" maxLength={500} className="storefront-input min-h-20" /></label>
        {error && <div role="alert" className="mt-5 flex gap-2 bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="shrink-0" size={18} />{error}</div>}
        <button disabled={submitting} className="storefront-primary-button mt-6 w-full" type="submit">
          {submitting ? <Loader2 className="animate-spin" size={19} /> : <CheckCircle2 size={19} />}
          {submitting ? 'جارٍ تثبيت الطلب…' : 'تأكيد الطلب بالدفع عند الاستلام'}
        </button>
        <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-stone-500"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-teal-700" />لا يرسل المتصفح أي سعر نهائي. يعيد الخادم التحقق من السعر والمخزون والتوصيل قبل إنشاء الطلب.</p>
      </aside>
    </form>
  );
}
