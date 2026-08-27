import { StorefrontThemeEditor } from '@/components/settings/storefront-theme/StorefrontThemeEditor';

export default function StorefrontThemeSettingsPage() {
  return <div className="mx-auto max-w-[1500px] space-y-6">
    <header><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">Storefront composition</p><h1 className="amos-heading mt-2 text-2xl font-black sm:text-3xl">مظهر واجهة المتجر</h1><p className="amos-muted mt-2 max-w-3xl text-sm leading-7">خصّص رموز المظهر ومقاطع الصفحة الرئيسية ضمن سجل آمن ومحدد. التسعير والسلة والدفع تبقى تحت سلطة خادم AMOS.</p></header>
    <StorefrontThemeEditor />
  </div>;
}
