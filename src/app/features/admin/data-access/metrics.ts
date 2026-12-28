import { t } from '../../../core/i18n/i18n';
import { Product } from '../../catalog/models/catalog.models';
import { Order, OrderStatus } from '../../orders/models/order.models';

export const PERIODS = [
  { id: 'week', get label() { return t('Semana', 'Week'); }, days: 7 },
  { id: 'month', get label() { return t('Mes', 'Month'); }, days: 30 },
  { id: 'quarter', get label() { return t('Trimestre', 'Quarter'); }, days: 90 },
  { id: 'semester', get label() { return t('Semestre', 'Half year'); }, days: 180 },
  { id: 'year', get label() { return t('Año', 'Year'); }, days: 365 },
] as const;

/** Días completos, ambos incluidos. */
export interface Range {
  from: Date;
  to: Date;
}

const day = (d: Date, offset = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
export const dayCount = (r: Range) => Math.round((day(r.to).getTime() - day(r.from).getTime()) / 86_400_000) + 1;
export const lastDays = (days: number, today = new Date()): Range => ({ from: day(today, 1 - days), to: day(today) });
export const previousRange = (r: Range): Range => ({ from: day(r.from, -dayCount(r)), to: day(r.from, -1) });
export const inRange = (iso: string, r: Range) => {
  const at = new Date(iso).getTime();
  return at >= day(r.from).getTime() && at < day(r.to, 1).getTime();
};

export interface Totals {
  income: number;
  orders: number;
  units: number;
  ticket: number;
  discounts: number;
  cancelled: number;
}

const money = (n: number) => Math.round(n * 100) / 100;

export function totals(orders: Order[]): Totals {
  const valid = orders.filter((o) => o.status !== 'CANCELLED');
  const income = money(valid.reduce((s, o) => s + o.total, 0));
  return {
    income,
    orders: valid.length,
    units: valid.reduce((s, o) => s + o.items.reduce((n, i) => n + i.quantity, 0), 0),
    ticket: valid.length ? money(income / valid.length) : 0,
    discounts: money(valid.reduce((s, o) => s + o.discountTotal, 0)),
    cancelled: orders.length - valid.length,
  };
}

export interface Bucket {
  label: string;
  income: number;
  orders: number;
}

/** Barras por día hasta un mes, por semana hasta cuatro meses y por mes en adelante. */
export function series(orders: Order[], r: Range): Bucket[] {
  const days = dayCount(r);
  const step = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
  const format = (d: Date) =>
    d.toLocaleDateString('es-ES', step === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });
  const buckets: Bucket[] = [];
  for (let from = day(r.from); from <= r.to; ) {
    const next = step === 'month' ? new Date(from.getFullYear(), from.getMonth() + 1, 1) : day(from, step === 'week' ? 7 : 1);
    const range = { from, to: day(next, -1) < r.to ? day(next, -1) : r.to };
    const sum = totals(orders.filter((o) => inRange(o.createdAt, range)));
    buckets.push({ label: format(from), income: sum.income, orders: sum.orders });
    from = next;
  }
  return buckets;
}

export interface Sales {
  id: string;
  name: string;
  category: string;
  units: number;
  income: number;
  /** Porcentaje del total vendido en el periodo (antes de cupones). */
  share: number;
}

function ranked(entries: Omit<Sales, 'share'>[]): Sales[] {
  const total = entries.reduce((s, e) => s + e.income, 0);
  return entries
    .map((e) => ({ ...e, income: money(e.income), share: total ? Math.round((e.income / total) * 100) : 0 }))
    .sort((a, b) => b.units - a.units || b.income - a.income);
}

export function salesByProduct(orders: Order[], products: Product[]): Sales[] {
  const categories = new Map(products.map((p) => [String(p.id), p.category.name]));
  const map = new Map<string, Omit<Sales, 'share'>>();
  for (const o of orders.filter((x) => x.status !== 'CANCELLED')) {
    for (const it of o.items) {
      const id = String(it.productId);
      const row = map.get(id) ?? { id, name: it.name, category: categories.get(id) ?? t('Sin categoría', 'Uncategorized'), units: 0, income: 0 };
      row.units += it.quantity;
      row.income += it.quantity * it.finalUnitPrice;
      map.set(id, row);
    }
  }
  return ranked([...map.values()]);
}

export function salesByCategory(sales: Sales[]): Sales[] {
  const map = new Map<string, Omit<Sales, 'share'>>();
  for (const s of sales) {
    const row = map.get(s.category) ?? { id: s.category, name: s.category, category: s.category, units: 0, income: 0 };
    row.units += s.units;
    row.income += s.income;
    map.set(s.category, row);
  }
  return ranked([...map.values()]);
}

export const countByStatus = (orders: Order[], status: OrderStatus) => orders.filter((o) => o.status === status).length;
