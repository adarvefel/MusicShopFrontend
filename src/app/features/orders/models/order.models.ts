import { t } from '../../../core/i18n/i18n';
export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';

export interface OrderItem {
  productId: string | number;
  name: string;
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
}

export interface Order {
  id: string | number;
  userId?: string | number;
  shippingAddress?: string | null;
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  couponCode?: string | null;
  total: number;
  createdAt: string;
  items: OrderItem[];
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  PENDING: { get label() { return t('Pendiente de pago', 'Awaiting payment'); }, cls: 'bg-amber-950 text-amber-300' },
  PAID: { get label() { return t('Pagado', 'Paid'); }, cls: 'bg-emerald-950 text-emerald-300' },
  SHIPPED: { get label() { return t('Enviado', 'Shipped'); }, cls: 'bg-sky-950 text-sky-300' },
  CANCELLED: { get label() { return t('Cancelado', 'Cancelled'); }, cls: 'bg-zinc-700 text-zinc-300' },
};
