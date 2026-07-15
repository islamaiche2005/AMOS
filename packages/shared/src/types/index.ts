export enum TenantRole {
  OWNER = 'OWNER',
  MANAGER = 'MANAGER',
  AGENT = 'AGENT',
}

export enum Permission {
  STORES_VIEW = 'STORES_VIEW',
  STORES_MANAGE = 'STORES_MANAGE',
  PRODUCTS_VIEW = 'PRODUCTS_VIEW',
  PRODUCTS_CREATE = 'PRODUCTS_CREATE',
  PRODUCTS_EDIT = 'PRODUCTS_EDIT',
  PRODUCTS_DELETE = 'PRODUCTS_DELETE',
  ORDERS_VIEW = 'ORDERS_VIEW',
  ORDERS_CREATE = 'ORDERS_CREATE',
  ORDERS_CONFIRM = 'ORDERS_CONFIRM',
  ORDERS_EDIT = 'ORDERS_EDIT',
  ORDERS_DELETE = 'ORDERS_DELETE',
  ORDERS_EXPORT = 'ORDERS_EXPORT',
  DELIVERY_VIEW = 'DELIVERY_VIEW',
  DELIVERY_MANAGE = 'DELIVERY_MANAGE',
  SHIPPING_VIEW = 'SHIPPING_VIEW',
  SHIPPING_MANAGE = 'SHIPPING_MANAGE',
  SHIPPING_RATES_MANAGE = 'SHIPPING_RATES_MANAGE',
  SHIPMENTS_VIEW = 'SHIPMENTS_VIEW',
  SHIPMENTS_CREATE = 'SHIPMENTS_CREATE',
  SHIPMENTS_UPDATE_STATUS = 'SHIPMENTS_UPDATE_STATUS',
  ANALYTICS_VIEW = 'ANALYTICS_VIEW',
  TEAM_VIEW = 'TEAM_VIEW',
  TEAM_MANAGE = 'TEAM_MANAGE',
  SETTINGS_VIEW = 'SETTINGS_VIEW',
  SETTINGS_MANAGE = 'SETTINGS_MANAGE',
  AUDIT_VIEW = 'AUDIT_VIEW',
  INVENTORY_VIEW = 'INVENTORY_VIEW',
  INVENTORY_MANAGE = 'INVENTORY_MANAGE',
}

export enum OrderStatus {
  NEW = 'NEW',
  PENDING_CONFIRMATION = 'PENDING_CONFIRMATION',
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  RETURNED = 'RETURNED',
  CANCELLED = 'CANCELLED',
}

export enum SubscriptionStatus {
  ACTIVE = 'ACTIVE',
  TRIALING = 'TRIALING',
  PAST_DUE = 'PAST_DUE',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export enum ProductStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum DeliveryType {
  HOME = 'HOME',
  OFFICE = 'OFFICE',
}

export enum ShipmentStatus {
  PENDING = 'PENDING',
  CREATED = 'CREATED',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  RETURNING = 'RETURNING',
  RETURNED = 'RETURNED',
  CANCELLED = 'CANCELLED',
  FAILED = 'FAILED',
}

export interface ApiResponse<T> {
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantScopedEntity extends BaseEntity {
  tenantId: string;
}

export interface SoftDeletableEntity {
  deletedAt: string | null;
}

export enum StockMovementType {
  RECEIPT = 'RECEIPT',
  ADJUSTMENT_IN = 'ADJUSTMENT_IN',
  ADJUSTMENT_OUT = 'ADJUSTMENT_OUT',
  RESERVATION = 'RESERVATION',
  RELEASE = 'RELEASE',
  FULFILLMENT = 'FULFILLMENT',
  RETURN = 'RETURN',
  TRANSFER_IN = 'TRANSFER_IN',
  TRANSFER_OUT = 'TRANSFER_OUT',
}
