import { Permission } from '../types';
import { Permissions } from './constants';

export const LegacyPermissionMap: Record<Permission, string[]> = {
  [Permission.STORES_VIEW]: [Permissions.STORES_READ],
  [Permission.STORES_MANAGE]: [Permissions.STORES_READ, Permissions.STORES_MANAGE],
  [Permission.PRODUCTS_VIEW]: [Permissions.PRODUCTS_READ],
  [Permission.PRODUCTS_CREATE]: [Permissions.PRODUCTS_CREATE],
  [Permission.PRODUCTS_EDIT]: [Permissions.PRODUCTS_UPDATE],
  [Permission.PRODUCTS_DELETE]: [Permissions.PRODUCTS_DELETE],
  [Permission.ORDERS_VIEW]: [Permissions.ORDERS_READ],
  [Permission.ORDERS_CREATE]: [Permissions.ORDERS_CREATE],
  [Permission.ORDERS_CONFIRM]: [Permissions.ORDERS_UPDATE], // Legacy
  [Permission.ORDERS_EDIT]: [Permissions.ORDERS_UPDATE],
  [Permission.ORDERS_DELETE]: [Permissions.ORDERS_DELETE],
  [Permission.ORDERS_EXPORT]: [Permissions.ORDERS_EXPORT],
  [Permission.DELIVERY_VIEW]: [Permissions.SHIPPING_READ], // Merging delivery & shipping concepts
  [Permission.DELIVERY_MANAGE]: [Permissions.SHIPPING_MANAGE],
  [Permission.SHIPPING_VIEW]: [Permissions.SHIPPING_READ],
  [Permission.SHIPPING_MANAGE]: [Permissions.SHIPPING_MANAGE],
  [Permission.SHIPPING_RATES_MANAGE]: [Permissions.SHIPPING_MANAGE],
  [Permission.SHIPMENTS_VIEW]: [Permissions.SHIPMENTS_READ],
  [Permission.SHIPMENTS_CREATE]: [Permissions.SHIPMENTS_CREATE],
  [Permission.SHIPMENTS_UPDATE_STATUS]: [Permissions.SHIPMENTS_UPDATE],
  [Permission.ANALYTICS_VIEW]: [Permissions.ANALYTICS_READ],
  [Permission.TEAM_VIEW]: [Permissions.TEAM_READ],
  [Permission.TEAM_MANAGE]: [Permissions.TEAM_MANAGE],
  [Permission.SETTINGS_VIEW]: [Permissions.SETTINGS_READ],
  [Permission.SETTINGS_MANAGE]: [Permissions.SETTINGS_MANAGE],
  [Permission.AUDIT_VIEW]: [Permissions.AUDIT_READ],
  [Permission.INVENTORY_VIEW]: [Permissions.INVENTORY_READ],
  [Permission.INVENTORY_MANAGE]: [Permissions.INVENTORY_MANAGE],
};
