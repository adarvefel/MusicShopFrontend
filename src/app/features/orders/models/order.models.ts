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
  PENDING: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-800' },
  PAID: { label: 'Pagado', cls: 'bg-emerald-100 text-emerald-800' },
  SHIPPED: { label: 'Enviado', cls: 'bg-sky-100 text-sky-800' },
  CANCELLED: { label: 'Cancelado', cls: 'bg-zinc-200 text-zinc-700' },
};
