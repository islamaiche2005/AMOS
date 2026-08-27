import type { Metadata } from 'next';
import { Inter, Cairo } from 'next/font/google';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'AMOS — E-Commerce Operations Platform',
    template: '%s | AMOS',
  },
  description:
    'AMOS is a multi-tenant SaaS e-commerce operations platform designed for the Algerian market. Manage stores, products, orders, and deliveries across all 58 wilayas.',
  keywords: [
    'e-commerce',
    'Algeria',
    'SaaS',
    'order management',
    'delivery',
    'wilayas',
  ],
};

import { AuthProvider } from '../providers/auth-provider';
import { AppearanceProvider } from '../providers/appearance-provider';
import { getServerSession } from '../lib/server-auth';

const appearanceBootstrap = `
(() => {
  try {
    const saved = localStorage.getItem('amos:appearance');
    const appearance = saved === 'light' || saved === 'dark'
      ? saved
      : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', appearance === 'dark');
    document.documentElement.dataset.appearance = appearance;
    document.documentElement.style.colorScheme = appearance;
  } catch (_) {}
})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, tenant, role } = await getServerSession();

  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} ${cairo.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} /></head>
      <body className="min-h-screen font-sans antialiased">
        <AppearanceProvider>
          <AuthProvider initialUser={user} initialTenant={tenant} initialRole={role}>{children}</AuthProvider>
        </AppearanceProvider>
      </body>
    </html>
  );
}
