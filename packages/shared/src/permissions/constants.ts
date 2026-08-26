export const Permissions = {
  // Products
  PRODUCTS_READ: 'products.read',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_UPDATE: 'products.update',
  PRODUCTS_DELETE: 'products.delete',

  // Orders
  ORDERS_READ: 'orders.read',
  ORDERS_CREATE: 'orders.create',
  ORDERS_UPDATE: 'orders.update',
  ORDERS_DELETE: 'orders.delete',
  ORDERS_EXPORT: 'orders.export',

  // Confirmation Center
  CONFIRMATION_QUEUE_READ: 'confirmation.queue.read',
  CONFIRMATION_DETAIL_READ: 'confirmation.detail.read',
  CONFIRMATION_ATTEMPT_CREATE: 'confirmation.attempt.create',
  CONFIRMATION_TRANSITION: 'confirmation.transition',
  CONFIRMATION_ASSIGN: 'confirmation.assign',

  // Fulfillment Center
  FULFILLMENT_QUEUE_READ: 'fulfillment.queue.read',
  FULFILLMENT_DETAIL_READ: 'fulfillment.detail.read',
  FULFILLMENT_PICK: 'fulfillment.pick',
  FULFILLMENT_PACK: 'fulfillment.pack',
  FULFILLMENT_SHORTAGE: 'fulfillment.shortage',
  FULFILLMENT_TRANSITION: 'fulfillment.transition',

  // Inventory & Warehouses
  INVENTORY_READ: 'inventory.read',
  INVENTORY_RECEIVE: 'inventory.receive',
  INVENTORY_ADJUST: 'inventory.adjust',
  INVENTORY_TRANSFER: 'inventory.transfer',
  INVENTORY_MANAGE: 'inventory.manage',

  // Returns
  RETURNS_READ: 'returns.read',
  RETURNS_MANAGE: 'returns.manage',
  RETURNS_RECEIVE: 'returns.receive',
  RETURNS_INSPECT: 'returns.inspect',

  // Customers
  CUSTOMERS_READ: 'customers.read',
  CUSTOMERS_CREATE: 'customers.create',
  CUSTOMERS_UPDATE: 'customers.update',
  CUSTOMERS_DELETE: 'customers.delete',

  // Shipping & Delivery
  SHIPPING_READ: 'shipping.read',
  SHIPPING_MANAGE: 'shipping.manage',
  SHIPMENTS_READ: 'shipments.read',
  SHIPMENTS_CREATE: 'shipments.create',
  SHIPMENTS_UPDATE: 'shipments.update',

  // Analytics
  ANALYTICS_READ: 'analytics.read',

  // Payments
  PAYMENTS_READ: 'payments.read',
  PAYMENTS_CAPTURE: 'payments.capture',
  PAYMENTS_REFUND: 'payments.refund',

  // Stores
  STORES_READ: 'stores.read',
  STORES_MANAGE: 'stores.manage',

  // Settings
  SETTINGS_READ: 'settings.read',
  SETTINGS_MANAGE: 'settings.manage',

  // Team & Users
  TEAM_READ: 'team.read',
  TEAM_MANAGE: 'team.manage',
  
  // Audit
  AUDIT_READ: 'audit.read',
  AUDIT_EXPORT: 'audit.export',

  // Roles
  ROLES_READ: 'roles.read',
  ROLES_CREATE: 'roles.create',
  ROLES_UPDATE: 'roles.update',
  ROLES_DELETE: 'roles.delete',
} as const;

export type PermissionType = typeof Permissions[keyof typeof Permissions];
