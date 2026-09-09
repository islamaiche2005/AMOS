import {
  Blocks,
  Bot,
  Box,
  Boxes,
  ChartNoAxesCombined,
  CircleDollarSign,
  LayoutDashboard,
  Megaphone,
  PackageCheck,
  Palette,
  PhoneCall,
  RotateCcw,
  Settings,
  ShoppingBag,
  Truck,
  UserRound,
  UsersRound,
  Warehouse,
} from 'lucide-react';

export const DESIGN_SYSTEM = {
  layout: {
    sidebarWidth: '272px',
    sidebarCollapsedWidth: '80px',
    topNavHeight: '68px',
    contentPadding: 'p-4 md:p-6',
    containerMaxWidth: 'max-w-[1600px]',
  },
  spacing: {
    sectionGap: 'gap-6',
    itemGap: 'gap-4',
    innerGap: 'gap-2',
  },
  colors: {
    primary: 'bg-primary text-primary-foreground',
    secondary: 'bg-secondary text-secondary-foreground',
    muted: 'text-muted-foreground',
    border: 'border-border',
    background: 'bg-background',
    card: 'bg-card text-card-foreground shadow-sm rounded-xl border border-border',
  },
  radius: {
    default: 'rounded-xl',
    sm: 'rounded-lg',
    full: 'rounded-full',
  },
  transitions: {
    default: 'transition-all duration-200 ease-in-out',
  },
} as const;

export const ROUTE_ICONS = {
  Dashboard: LayoutDashboard,
  Orders: ShoppingBag,
  Confirmation: PhoneCall,
  Fulfillment: PackageCheck,
  Shipping: Truck,
  Products: Box,
  Inventory: Boxes,
  Warehouses: Warehouse,
  Returns: RotateCcw,
  Customers: UserRound,
  Finance: CircleDollarSign,
  Marketing: Megaphone,
  Analytics: ChartNoAxesCombined,
  Users: UsersRound,
  Plugins: Blocks,
  AI: Bot,
  Settings,
  StorefrontTheme: Palette,
} as const;

export const NAVIGATION_LINKS = [
  { name: 'لوحة التشغيل', shortName: 'الرئيسية', href: '/dashboard', icon: ROUTE_ICONS.Dashboard },
  { name: 'الطلبات', shortName: 'الطلبات', href: '/dashboard/orders', icon: ROUTE_ICONS.Orders },
  { name: 'مركز التأكيد', shortName: 'التأكيد', href: '/dashboard/confirmation', icon: ROUTE_ICONS.Confirmation },
  { name: 'المخزون والتجهيز', shortName: 'التجهيز', href: '/dashboard/fulfillment', icon: ROUTE_ICONS.Fulfillment },
  { name: 'المخزون', shortName: 'المخزون', href: '/dashboard/inventory', icon: ROUTE_ICONS.Inventory },
  { name: 'المستودعات', shortName: 'المستودعات', href: '/dashboard/warehouses', icon: ROUTE_ICONS.Warehouses },
  { name: 'المرتجعات', shortName: 'المرتجعات', href: '/dashboard/returns', icon: ROUTE_ICONS.Returns },
  { name: 'الشحن', shortName: 'الشحن', href: '/dashboard/shipping', icon: ROUTE_ICONS.Shipping },
  { name: 'المنتجات', shortName: 'المنتجات', href: '/dashboard/products', icon: ROUTE_ICONS.Products },
  { name: 'العملاء', shortName: 'العملاء', href: '/dashboard/customers', icon: ROUTE_ICONS.Customers },
  { name: 'المالية', shortName: 'المالية', href: '/dashboard/finance', icon: ROUTE_ICONS.Finance },
  { name: 'التسويق', shortName: 'التسويق', href: '/dashboard/marketing', icon: ROUTE_ICONS.Marketing },
  { name: 'التحليلات', shortName: 'التحليلات', href: '/dashboard/analytics', icon: ROUTE_ICONS.Analytics },
  { name: 'الفريق', shortName: 'الفريق', href: '/dashboard/users', icon: ROUTE_ICONS.Users },
  { name: 'التطبيقات', shortName: 'التطبيقات', href: '/dashboard/plugins', icon: ROUTE_ICONS.Plugins },
  { name: 'مظهر المتجر', shortName: 'المظهر', href: '/dashboard/storefront-theme', icon: ROUTE_ICONS.StorefrontTheme },
  { name: 'AMOS AI', shortName: 'AI', href: '/dashboard/ai', icon: ROUTE_ICONS.AI },
  { name: 'الإعدادات', shortName: 'الإعدادات', href: '/dashboard/settings', icon: ROUTE_ICONS.Settings },
] as const;

export const DASHBOARD_ROUTE_LABELS = Object.fromEntries(
  NAVIGATION_LINKS.map((link) => [link.href, link.name]),
) as Record<string, string>;
