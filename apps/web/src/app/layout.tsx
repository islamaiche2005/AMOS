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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} ${cairo.variable}`}>
      <body className="min-h-screen bg-surface-50 font-sans antialiased dark:bg-surface-950">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
