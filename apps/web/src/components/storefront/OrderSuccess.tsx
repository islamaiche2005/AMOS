'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { formatDzd } from '@/lib/storefront-api';
import { StorefrontOrderReceipt } from '@/types/storefront';

export function OrderSuccess({ storeId }: { storeId: string }) {
  const [receipt, setReceipt] = useState<StorefrontOrderReceipt | null>(null);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`amos:storefront-receipt:${storeId}`);
      if (saved) setReceipt(JSON.parse(saved));
    } catch {
      setReceipt(null);
    }
  }, [storeId]);
  return (
    <div className="storefront-success">
      <CheckCircle2 size={54} className="text-teal-700" />
      <p className="mt-5 text-sm font-bold text-teal-800">تم استلام طلبك</p>
      <h1 className="mt-2 text-3xl font-black text-stone-950">شكرًا لك</h1>
      <p className="mt-3 max-w-md leading-7 text-stone-600">سيتواصل فريق المتجر لتأكيد الطلب ووجهة التوصيل قبل الشحن.</p>
      {receipt ? (
        <dl className="mt-8 grid w-full max-w-md gap-3 border-y border-dashed border-stone-300 py-5 text-sm">
          <div className="flex justify-between"><dt>مرجع الطلب</dt><dd className="font-data font-bold" dir="ltr">{receipt.orderReference}</dd></div>
          <div className="flex justify-between"><dt>التوصيل</dt><dd className="font-data font-bold">{formatDzd(receipt.shippingTotal)}</dd></div>
          <div className="flex justify-between text-base"><dt>المجموع</dt><dd className="font-data font-black">{formatDzd(receipt.total)}</dd></div>
        </dl>
      ) : <p className="mt-6 rounded-sm bg-amber-50 p-3 text-sm text-amber-900">تم إنشاء الطلب، لكن تفاصيل الإيصال متاحة فقط في جلسة المتصفح التي أنشأته.</p>}
      <Link href={`/store/${storeId}`} className="storefront-primary-button mt-8">العودة إلى المتجر</Link>
    </div>
  );
}
