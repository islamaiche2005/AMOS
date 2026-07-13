import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 px-4 text-center">
      <div className="animate-fade-in space-y-8">
        <div className="space-y-4">
          <h1 className="text-6xl font-bold tracking-tight text-white sm:text-7xl">
            AMOS
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-brand-100 sm:text-xl">
            منصة إدارة عمليات التجارة الإلكترونية متعددة المستأجرين للسوق الجزائري
          </p>
          <p className="text-sm text-brand-200">
            Multi-Tenant SaaS E-Commerce Operations Platform for Algeria
          </p>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="amos-btn rounded-full bg-white px-8 py-3 text-base font-semibold text-brand-700 shadow-lg transition-all hover:bg-brand-50 hover:shadow-xl"
          >
            تسجيل الدخول
          </Link>
          <Link
            href="/login"
            className="amos-btn rounded-full border-2 border-white/30 px-8 py-3 text-base font-semibold text-white backdrop-blur-sm transition-all hover:border-white/60 hover:bg-white/10"
          >
            إنشاء حساب جديد
          </Link>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-brand-100 backdrop-blur-sm">
          <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent-400"></span>
          Phase 1 — Foundation Complete
        </div>
      </div>
    </main>
  );
}
