import { OrderStatus } from '../types';

export interface OrderStatusConfig {
  status: OrderStatus;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  color: string;
  bgColor: string;
}

export const ORDER_STATUS_CONFIG: OrderStatusConfig[] = [
  { status: OrderStatus.NEW, labelAr: 'جديد', labelFr: 'Nouveau', labelEn: 'New', color: 'text-blue-700', bgColor: 'bg-blue-100' },
  { status: OrderStatus.PENDING_CONFIRMATION, labelAr: 'في انتظار التأكيد', labelFr: 'En attente', labelEn: 'Pending Confirmation', color: 'text-yellow-700', bgColor: 'bg-yellow-100' },
  { status: OrderStatus.CONFIRMED, labelAr: 'مؤكد', labelFr: 'Confirmé', labelEn: 'Confirmed', color: 'text-green-700', bgColor: 'bg-green-100' },
  { status: OrderStatus.PROCESSING, labelAr: 'قيد المعالجة', labelFr: 'En cours', labelEn: 'Processing', color: 'text-indigo-700', bgColor: 'bg-indigo-100' },
  { status: OrderStatus.SHIPPED, labelAr: 'تم الشحن', labelFr: 'Expédié', labelEn: 'Shipped', color: 'text-purple-700', bgColor: 'bg-purple-100' },
  { status: OrderStatus.IN_TRANSIT, labelAr: 'في الطريق', labelFr: 'En transit', labelEn: 'In Transit', color: 'text-cyan-700', bgColor: 'bg-cyan-100' },
  { status: OrderStatus.DELIVERED, labelAr: 'تم التوصيل', labelFr: 'Livré', labelEn: 'Delivered', color: 'text-emerald-700', bgColor: 'bg-emerald-100' },
  { status: OrderStatus.RETURNED, labelAr: 'مرتجع', labelFr: 'Retourné', labelEn: 'Returned', color: 'text-orange-700', bgColor: 'bg-orange-100' },
  { status: OrderStatus.CANCELLED, labelAr: 'ملغى', labelFr: 'Annulé', labelEn: 'Cancelled', color: 'text-red-700', bgColor: 'bg-red-100' },
];

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.NEW]: [OrderStatus.PENDING_CONFIRMATION, OrderStatus.CANCELLED],
  [OrderStatus.PENDING_CONFIRMATION]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.IN_TRANSIT, OrderStatus.RETURNED],
  [OrderStatus.IN_TRANSIT]: [OrderStatus.DELIVERED, OrderStatus.RETURNED],
  [OrderStatus.DELIVERED]: [OrderStatus.RETURNED],
  [OrderStatus.RETURNED]: [],
  [OrderStatus.CANCELLED]: [],
};
