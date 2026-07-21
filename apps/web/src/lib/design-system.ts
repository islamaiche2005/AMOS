import {
  Package,
  Boxes,
  ShoppingCart,
  Truck,
  Users,
  CreditCard,
  Megaphone,
  Settings,
  Puzzle,
  LineChart,
  Bot
} from 'lucide-react';

export const DESIGN_SYSTEM = {
  layout: {
    sidebarWidth: '256px',
    topNavHeight: '64px',
    contentPadding: 'p-6 md:p-8',
    containerMaxWidth: 'max-w-7xl',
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
  Dashboard: LineChart,
  Products: Package,
  Inventory: Boxes,
  Orders: ShoppingCart,
  Shipping: Truck,
  Customers: Users,
  Finance: CreditCard,
  Marketing: Megaphone,
  Users: Users, // Can use a different icon if needed
  Settings: Settings,
  Plugins: Puzzle,
  Analytics: LineChart,
  AI: Bot,
} as const;

export const NAVIGATION_LINKS = [
  { name: 'Dashboard', href: '/dashboard', icon: ROUTE_ICONS.Dashboard },
  { name: 'Products', href: '/dashboard/products', icon: ROUTE_ICONS.Products },
  { name: 'Inventory', href: '/dashboard/inventory', icon: ROUTE_ICONS.Inventory },
  { name: 'Orders', href: '/dashboard/orders', icon: ROUTE_ICONS.Orders },
  { name: 'Shipping', href: '/dashboard/shipping', icon: ROUTE_ICONS.Shipping },
  { name: 'Customers', href: '/dashboard/customers', icon: ROUTE_ICONS.Customers },
  { name: 'Finance', href: '/dashboard/finance', icon: ROUTE_ICONS.Finance },
  { name: 'Marketing', href: '/dashboard/marketing', icon: ROUTE_ICONS.Marketing },
  { name: 'Users', href: '/dashboard/users', icon: ROUTE_ICONS.Users },
  { name: 'Settings', href: '/dashboard/settings', icon: ROUTE_ICONS.Settings },
  { name: 'Plugins', href: '/dashboard/plugins', icon: ROUTE_ICONS.Plugins },
  { name: 'Analytics', href: '/dashboard/analytics', icon: ROUTE_ICONS.Analytics },
  { name: 'AI', href: '/dashboard/ai', icon: ROUTE_ICONS.AI },
] as const;
