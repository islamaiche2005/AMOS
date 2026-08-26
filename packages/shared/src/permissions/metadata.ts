import { Permissions, PermissionType } from './constants';

export interface PermissionMetadata {
  id: PermissionType;
  name: string;
  module: string;
  description: string;
}

export const PermissionsMetadata: Record<PermissionType, PermissionMetadata> = {
  // Products
  [Permissions.PRODUCTS_READ]: { id: Permissions.PRODUCTS_READ, name: 'Read Products', module: 'Products', description: 'View products' },
  [Permissions.PRODUCTS_CREATE]: { id: Permissions.PRODUCTS_CREATE, name: 'Create Products', module: 'Products', description: 'Create new products' },
  [Permissions.PRODUCTS_UPDATE]: { id: Permissions.PRODUCTS_UPDATE, name: 'Update Products', module: 'Products', description: 'Edit existing products' },
  [Permissions.PRODUCTS_DELETE]: { id: Permissions.PRODUCTS_DELETE, name: 'Delete Products', module: 'Products', description: 'Delete products' },

  // Orders
  [Permissions.ORDERS_READ]: { id: Permissions.ORDERS_READ, name: 'Read Orders', module: 'Orders', description: 'View orders' },
  [Permissions.ORDERS_CREATE]: { id: Permissions.ORDERS_CREATE, name: 'Create Orders', module: 'Orders', description: 'Create new orders' },
  [Permissions.ORDERS_UPDATE]: { id: Permissions.ORDERS_UPDATE, name: 'Update Orders', module: 'Orders', description: 'Edit existing orders' },
  [Permissions.ORDERS_DELETE]: { id: Permissions.ORDERS_DELETE, name: 'Delete Orders', module: 'Orders', description: 'Delete orders' },
  [Permissions.ORDERS_EXPORT]: { id: Permissions.ORDERS_EXPORT, name: 'Export Orders', module: 'Orders', description: 'Export orders data' },

  // Confirmation Center
  [Permissions.CONFIRMATION_QUEUE_READ]: { id: Permissions.CONFIRMATION_QUEUE_READ, name: 'View Confirmation Queue', module: 'Confirmation Center', description: 'View paginated confirmation work' },
  [Permissions.CONFIRMATION_DETAIL_READ]: { id: Permissions.CONFIRMATION_DETAIL_READ, name: 'View Confirmation Detail', module: 'Confirmation Center', description: 'View a confirmation work item' },
  [Permissions.CONFIRMATION_ATTEMPT_CREATE]: { id: Permissions.CONFIRMATION_ATTEMPT_CREATE, name: 'Record Confirmation Attempts', module: 'Confirmation Center', description: 'Record attempts and operational notes' },
  [Permissions.CONFIRMATION_TRANSITION]: { id: Permissions.CONFIRMATION_TRANSITION, name: 'Transition Confirmation', module: 'Confirmation Center', description: 'Apply canonical confirmation transitions' },
  [Permissions.CONFIRMATION_ASSIGN]: { id: Permissions.CONFIRMATION_ASSIGN, name: 'Assign Confirmation Work', module: 'Confirmation Center', description: 'Assign confirmation work to eligible users' },

  // Fulfillment Center
  [Permissions.FULFILLMENT_QUEUE_READ]: { id: Permissions.FULFILLMENT_QUEUE_READ, name: 'View Fulfillment Queue', module: 'Fulfillment Center', description: 'View bounded fulfillment work' },
  [Permissions.FULFILLMENT_DETAIL_READ]: { id: Permissions.FULFILLMENT_DETAIL_READ, name: 'View Fulfillment Detail', module: 'Fulfillment Center', description: 'View fulfillment item and reservation evidence' },
  [Permissions.FULFILLMENT_PICK]: { id: Permissions.FULFILLMENT_PICK, name: 'Pick Fulfillment Items', module: 'Fulfillment Center', description: 'Record absolute picked quantities' },
  [Permissions.FULFILLMENT_PACK]: { id: Permissions.FULFILLMENT_PACK, name: 'Pack Fulfillment Items', module: 'Fulfillment Center', description: 'Record absolute packed quantities' },
  [Permissions.FULFILLMENT_SHORTAGE]: { id: Permissions.FULFILLMENT_SHORTAGE, name: 'Report Fulfillment Shortage', module: 'Fulfillment Center', description: 'Report or clear item-level shortages' },
  [Permissions.FULFILLMENT_TRANSITION]: { id: Permissions.FULFILLMENT_TRANSITION, name: 'Transition Fulfillment', module: 'Fulfillment Center', description: 'Apply canonical fulfillment transitions and shipment handoff' },

  // Inventory & Warehouses
  [Permissions.INVENTORY_READ]: { id: Permissions.INVENTORY_READ, name: 'Read Inventory', module: 'Inventory', description: 'View inventory and warehouses' },
  [Permissions.INVENTORY_RECEIVE]: { id: Permissions.INVENTORY_RECEIVE, name: 'Receive Inventory', module: 'Inventory', description: 'Receive stock into an explicitly scoped warehouse' },
  [Permissions.INVENTORY_ADJUST]: { id: Permissions.INVENTORY_ADJUST, name: 'Adjust Inventory', module: 'Inventory', description: 'Record controlled delta stock adjustments' },
  [Permissions.INVENTORY_TRANSFER]: { id: Permissions.INVENTORY_TRANSFER, name: 'Transfer Inventory', module: 'Inventory', description: 'Transfer stock between warehouses in the same store' },
  [Permissions.INVENTORY_MANAGE]: { id: Permissions.INVENTORY_MANAGE, name: 'Manage Inventory', module: 'Inventory', description: 'Manage inventory and warehouses' },

  // Returns
  [Permissions.RETURNS_READ]: { id: Permissions.RETURNS_READ, name: 'Read Returns', module: 'Returns', description: 'View store-scoped return cases and item evidence' },
  [Permissions.RETURNS_MANAGE]: { id: Permissions.RETURNS_MANAGE, name: 'Manage Returns', module: 'Returns', description: 'Create, advance, and close return cases' },
  [Permissions.RETURNS_RECEIVE]: { id: Permissions.RETURNS_RECEIVE, name: 'Receive Returns', module: 'Returns', description: 'Receive exact return quantities into a scoped warehouse' },
  [Permissions.RETURNS_INSPECT]: { id: Permissions.RETURNS_INSPECT, name: 'Inspect Returns', module: 'Returns', description: 'Classify received return items as sellable or damaged' },

  // Customers
  [Permissions.CUSTOMERS_READ]: { id: Permissions.CUSTOMERS_READ, name: 'Read Customers', module: 'Customers', description: 'View customers' },
  [Permissions.CUSTOMERS_CREATE]: { id: Permissions.CUSTOMERS_CREATE, name: 'Create Customers', module: 'Customers', description: 'Create new customers' },
  [Permissions.CUSTOMERS_UPDATE]: { id: Permissions.CUSTOMERS_UPDATE, name: 'Update Customers', module: 'Customers', description: 'Edit existing customers' },
  [Permissions.CUSTOMERS_DELETE]: { id: Permissions.CUSTOMERS_DELETE, name: 'Delete Customers', module: 'Customers', description: 'Delete customers' },

  // Shipping & Delivery
  [Permissions.SHIPPING_READ]: { id: Permissions.SHIPPING_READ, name: 'Read Shipping', module: 'Shipping', description: 'View shipping providers and settings' },
  [Permissions.SHIPPING_MANAGE]: { id: Permissions.SHIPPING_MANAGE, name: 'Manage Shipping', module: 'Shipping', description: 'Manage shipping providers and settings' },
  [Permissions.SHIPMENTS_READ]: { id: Permissions.SHIPMENTS_READ, name: 'Read Shipments', module: 'Shipping', description: 'View shipments' },
  [Permissions.SHIPMENTS_CREATE]: { id: Permissions.SHIPMENTS_CREATE, name: 'Create Shipments', module: 'Shipping', description: 'Create shipments' },
  [Permissions.SHIPMENTS_UPDATE]: { id: Permissions.SHIPMENTS_UPDATE, name: 'Update Shipments', module: 'Shipping', description: 'Update shipments' },

  // Analytics
  [Permissions.ANALYTICS_READ]: { id: Permissions.ANALYTICS_READ, name: 'Read Analytics', module: 'Analytics', description: 'View analytics and reports' },

  // Payments
  [Permissions.PAYMENTS_READ]: { id: Permissions.PAYMENTS_READ, name: 'Read Payments', module: 'Payments', description: 'View payments' },
  [Permissions.PAYMENTS_CAPTURE]: { id: Permissions.PAYMENTS_CAPTURE, name: 'Capture Payments', module: 'Payments', description: 'Capture payments' },
  [Permissions.PAYMENTS_REFUND]: { id: Permissions.PAYMENTS_REFUND, name: 'Refund Payments', module: 'Payments', description: 'Refund payments' },

  // Stores
  [Permissions.STORES_READ]: { id: Permissions.STORES_READ, name: 'Read Stores', module: 'Stores', description: 'View store information' },
  [Permissions.STORES_MANAGE]: { id: Permissions.STORES_MANAGE, name: 'Manage Stores', module: 'Stores', description: 'Manage store information' },

  // Settings
  [Permissions.SETTINGS_READ]: { id: Permissions.SETTINGS_READ, name: 'Read Settings', module: 'Settings', description: 'View settings' },
  [Permissions.SETTINGS_MANAGE]: { id: Permissions.SETTINGS_MANAGE, name: 'Manage Settings', module: 'Settings', description: 'Manage settings' },

  // Team & Users
  [Permissions.TEAM_READ]: { id: Permissions.TEAM_READ, name: 'Read Team', module: 'Team', description: 'View team members' },
  [Permissions.TEAM_MANAGE]: { id: Permissions.TEAM_MANAGE, name: 'Manage Team', module: 'Team', description: 'Manage team members' },

  // Audit
  [Permissions.AUDIT_READ]: { id: Permissions.AUDIT_READ, name: 'Read Audit Logs', module: 'Audit', description: 'View audit logs' },
  [Permissions.AUDIT_EXPORT]: { id: Permissions.AUDIT_EXPORT, name: 'Export Audit Logs', module: 'Audit', description: 'Export audit logs' },

  // Roles
  [Permissions.ROLES_READ]: { id: Permissions.ROLES_READ, name: 'Read Roles', module: 'Roles', description: 'View roles and permissions' },
  [Permissions.ROLES_CREATE]: { id: Permissions.ROLES_CREATE, name: 'Create Roles', module: 'Roles', description: 'Create new custom roles' },
  [Permissions.ROLES_UPDATE]: { id: Permissions.ROLES_UPDATE, name: 'Update Roles', module: 'Roles', description: 'Update existing custom roles' },
  [Permissions.ROLES_DELETE]: { id: Permissions.ROLES_DELETE, name: 'Delete Roles', module: 'Roles', description: 'Delete custom roles' },
};
