import { Order } from '../../orders/models/order.models';
import { lastDays, previousRange, salesByProduct, series, totals, inRange } from './metrics';

const order = (createdAt: Date, status: Order['status'], quantity: number): Order => ({
  id: createdAt.getTime(), status, subtotal: quantity * 10, discountTotal: 0, total: quantity * 10,
  createdAt: createdAt.toISOString(),
  items: [{ productId: 'p', name: 'Púa', quantity, unitPrice: 10, finalUnitPrice: 10 }],
});

describe('métricas', () => {
  const today = new Date(2026, 11, 11, 12);
  const orders = [order(today, 'PAID', 2), order(new Date(2026, 11, 5, 0, 1), 'PENDING', 1), order(today, 'CANCELLED', 9), order(new Date(2026, 11, 4), 'PAID', 5)];

  it('filtra por periodo e ignora cancelados', () => {
    const week = lastDays(7, today);
    const current = orders.filter((o) => inRange(o.createdAt, week));
    expect(totals(current)).toMatchObject({ income: 30, orders: 2, units: 3, ticket: 15, cancelled: 1 });
    expect(orders.filter((o) => inRange(o.createdAt, previousRange(week))).length).toBe(1);
    expect(salesByProduct(current, [])[0]).toMatchObject({ units: 3, income: 30, share: 100 });
  });

  it('agrupa por día, semana o mes sin perder ventas', () => {
    for (const [days, buckets, income] of [[7, 7, 30], [90, 13, 80], [365, 13, 80]]) {
      const result = series(orders, lastDays(days, today));
      expect(result.length).toBe(buckets);
      expect(result.reduce((s, b) => s + b.income, 0)).toBe(income);
    }
  });
});
