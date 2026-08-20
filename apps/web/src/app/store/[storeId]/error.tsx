'use client';

export default function StorefrontError({ reset }: { error: Error; reset: () => void }) {
  return <div className="storefront-empty"><h1 className="text-2xl font-black">تعذر تحميل المتجر</h1><p>تحقق من الاتصال ثم حاول مرة أخرى.</p><button onClick={reset} className="storefront-primary-button">إعادة المحاولة</button></div>;
}
