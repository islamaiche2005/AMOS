import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'تسجيل الدخول',
  description: 'تسجيل الدخول إلى منصة AMOS لإدارة عمليات التجارة الإلكترونية',
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12">
        <div className="max-w-md text-center">
          <h1 className="text-5xl font-bold text-white">AMOS</h1>
          <p className="mt-4 text-lg text-brand-100">
            منصة إدارة عمليات التجارة الإلكترونية الرائدة في الجزائر
          </p>
          <div className="mt-8 flex justify-center gap-6 text-brand-200">
            <div className="text-center">
              <p className="text-3xl font-bold text-white">58</p>
              <p className="text-sm">ولاية</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-white">∞</p>
              <p className="text-sm">متاجر</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-white">24/7</p>
              <p className="text-sm">تتبع</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex w-full items-center justify-center p-8 lg:w-1/2">
        <div className="w-full max-w-md animate-fade-in space-y-8">
          <div className="text-center lg:hidden">
            <h1 className="text-4xl font-bold text-brand-600">AMOS</h1>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-surface-900 dark:text-surface-50">
              تسجيل الدخول
            </h2>
            <p className="text-surface-500">
              أدخل بيانات اعتمادك للوصول إلى لوحة التحكم
            </p>
          </div>

          <form className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-surface-700 dark:text-surface-300"
              >
                البريد الإلكتروني
              </label>
              <input
                id="email"
                type="email"
                placeholder="email@example.com"
                className="amos-input"
                dir="ltr"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-surface-700 dark:text-surface-300"
                >
                  كلمة المرور
                </label>
                <Link
                  href="#"
                  className="text-sm text-brand-600 hover:text-brand-500"
                >
                  نسيت كلمة المرور؟
                </Link>
              </div>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                className="amos-input"
                dir="ltr"
              />
            </div>

            <button
              type="submit"
              className="amos-btn-primary w-full py-3 text-base"
            >
              تسجيل الدخول
            </button>
          </form>

          <p className="text-center text-sm text-surface-500">
            ليس لديك حساب؟{' '}
            <Link
              href="#"
              className="font-medium text-brand-600 hover:text-brand-500"
            >
              إنشاء حساب جديد
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
