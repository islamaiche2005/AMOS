import { OrderStatus } from '../enums/order-status.enum';
import { OrderSource } from '../enums/order-source.enum';
import { OrderPriority } from '../enums/order-priority.enum';
import { OrderItem } from './order-item.entity';
import { OrderFinancialSummary } from '../models/order-financial-summary.model';

/**
 * OrderAddress — immutable snapshot of address at the time of ordering.
 */
export interface OrderAddress {
  readonly fullName: string;
  readonly phone: string;
  readonly phone2?: string;
  readonly streetLine1: string;
  readonly streetLine2?: string;
  readonly city: string;
  readonly state?: string;
  readonly zipCode?: string;
  readonly country: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

/**
 * Order — the central aggregate root of the AMOS platform.
 *
 * Every business operation in AMOS ultimately connects to an Order:
 * - Products provide the catalog items that become OrderItems.
 * - Customers own Orders.
 * - Inventory is reserved/released based on Order transitions.
 * - Shipping is initiated from Orders.
 * - Payments are collected for Orders.
 * - Confirmation validates Orders before fulfillment.
 * - Notifications are triggered by Order lifecycle events.
 * - Statistics are derived from Order data.
 *
 * The Order entity is provider-independent. It knows nothing about
 * shipping providers, payment gateways, or external platforms.
 */
export interface Order {
  readonly id: string;
  readonly tenantId: string;
  readonly externalReference?: string;
  readonly customerId: string;
  readonly deliveryAddress: OrderAddress;
  readonly billingAddress?: OrderAddress;
  readonly items: OrderItem[];
  readonly status: OrderStatus;
  readonly source: OrderSource;
  readonly priority: OrderPriority;
  readonly financialSummary: OrderFinancialSummary;
  readonly shipmentId?: string;
  readonly paymentId?: string;
  readonly notes?: string;
  readonly tags: string[];
  readonly metadata?: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
