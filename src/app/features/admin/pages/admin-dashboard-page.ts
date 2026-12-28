import { t } from '../../../core/i18n/i18n';
import { money } from '../../../shared/money';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, expand, forkJoin, map, reduce } from 'rxjs';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product } from '../../catalog/models/catalog.models';
import { OrdersService } from '../../orders/data-access/orders.service';
import { ORDER_STATUS_META, OrderStatus } from '../../orders/models/order.models';
import { PERIODS, Range, countByStatus, dayCount, inRange, lastDays, previousRange, salesByCategory, salesByProduct, series, totals } from '../data-access/metrics';
import { AdminNav } from '../ui/admin-nav';
import { DataTransfer } from '../ui/data-transfer';

const LOW_STOCK = 5;

const parseDay = (value: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Métricas calculadas en el cliente (no hay endpoint de métricas en el contrato). */
@Component({
  selector: 'app-admin-dashboard-page',
  imports: [PricePipe, RouterLink, Spinner, StateMessage, AdminNav, DataTransfer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-nav />
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold tracking-tight">{{ t('Panel de métricas', 'Metrics dashboard') }}</h1>
      <a routerLink="/admin/products/new" class="inline-flex min-h-11 items-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-black hover:bg-accent-hover">{{ t('+ Nuevo producto', '+ New product') }}</a>
    </div>

    <div class="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
      <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="t('Periodo', 'Period')">
        @for (p of periods; track p.id) {
          <button type="button" (click)="pick(p.days)" [attr.aria-pressed]="!custom() && days() === p.days"
            class="min-h-11 rounded-full border border-zinc-600 px-4 text-sm font-semibold hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-black">{{ p.label }}</button>
        }
      </div>
      <form class="flex flex-wrap items-end gap-2" (submit)="applyDates($event, from.value, to.value)">
        <label class="text-xs text-zinc-300">{{ t('Desde', 'From') }}
          <input #from type="date" required [value]="inputFrom()" [max]="todayInput" class="mt-1 block min-h-11 rounded-lg border border-zinc-600 px-2 text-sm" />
        </label>
        <label class="text-xs text-zinc-300">{{ t('Hasta', 'To') }}
          <input #to type="date" required [value]="inputTo()" [max]="todayInput" class="mt-1 block min-h-11 rounded-lg border border-zinc-600 px-2 text-sm" />
        </label>
        <button type="submit" class="min-h-11 rounded-full border border-zinc-500 px-5 text-sm font-semibold hover:border-accent">{{ t('Ver fechas', 'Show dates') }}</button>
      </form>
      @if (dateError()) { <p role="alert" class="w-full text-sm text-red-300">{{ dateError() }}</p> }
    </div>

    @if (data.isLoading() && !data.hasValue()) {
      <app-spinner [label]="t('Calculando métricas…', 'Calculating metrics…')" />
    } @else if (data.error()) {
      <app-state-message kind="error" [title]="t('No se pudieron cargar las métricas', 'Couldn’t load the metrics')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="data.reload()" />
    } @else {
      <p class="mb-3 text-sm text-zinc-400" role="status">{{ rangeLabel() }} · {{ t('comparado con los', 'compared with the previous') }} {{ length() }} {{ t('días anteriores', 'days') }}</p>

      <dl class="grid grid-cols-2 gap-3 lg:grid-cols-3">
        @for (k of kpis(); track $index) {
          <div class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <dt class="text-xs uppercase tracking-wide text-zinc-400">{{ k.label }}</dt>
            <dd class="mt-1 font-display text-2xl tabular-nums text-zinc-50 sm:text-3xl">{{ k.value }}</dd>
            <dd class="mt-1 text-xs" [class]="k.trend > 0 ? 'text-emerald-300' : k.trend < 0 ? 'text-red-300' : 'text-zinc-400'">{{ k.hint }}</dd>
          </div>
        }
      </dl>

      @if (!now().orders) {
        <p class="mt-4 rounded-2xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-300">{{ t('No hay ventas en este periodo. Prueba con un periodo más largo.', 'No sales in this period. Try a longer one.') }}</p>
      }

      <section class="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-sales">
        <h2 id="d-sales" class="font-display text-xl">{{ t('Ingresos en el tiempo', 'Revenue over time') }}</h2>
        <div class="mt-4 flex h-44 items-end gap-1" aria-hidden="true">
          @for (b of bars(); track $index) {
            <div class="h-full flex-1 content-end" [title]="b.label + ': ' + (b.income | price)">
              <div class="w-full rounded-t bg-accent" [style.height.%]="b.pct"></div>
            </div>
          }
        </div>
        <div class="mt-1 flex justify-between text-xs text-zinc-400" aria-hidden="true">
          <span>{{ bars()[0]?.label }}</span><span>{{ bars().at(-1)?.label }}</span>
        </div>
        <details class="mt-3 text-sm">
          <summary class="cursor-pointer text-zinc-300">{{ t('Ver en tabla', 'View as table') }}</summary>
          <table class="mt-2 w-full text-left">
            <thead><tr><th scope="col">{{ t('Desde', 'From') }}</th><th scope="col">{{ t(t('Pedidos', 'Orders'), 'Orders') }}</th><th scope="col" class="text-right">{{ t(t('Ingresos', 'Revenue'), 'Revenue') }}</th></tr></thead>
            <tbody>@for (b of bars(); track $index) { <tr class="border-t border-zinc-800"><td>{{ b.label }}</td><td>{{ b.orders }}</td><td class="text-right tabular-nums">{{ b.income | price }}</td></tr> }</tbody>
          </table>
        </details>
      </section>

      <section class="mt-6 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-top">
        <h2 id="d-top" class="font-display text-xl">{{ t('Más vendidos', 'Best sellers') }}</h2>
        @if (!products().length) {
          <p class="mt-3 text-sm text-zinc-300">{{ t('Sin ventas en el periodo.', 'No sales in this period.') }}</p>
        } @else {
          <table class="mt-3 w-full min-w-[36rem] text-left text-sm">
            <thead><tr><th scope="col" class="py-2">#</th><th scope="col">{{ t('Producto', 'Product') }}</th><th scope="col">{{ t('Categoría', 'Category') }}</th><th scope="col" class="text-right">{{ t('Unidades', 'Units') }}</th><th scope="col" class="text-right">{{ t('Vendido', 'Sold') }}</th><th scope="col" class="text-right">{{ t('Del total', 'Share') }}</th></tr></thead>
            <tbody>
              @for (p of shown(); track p.id; let i = $index) {
                <tr class="border-t border-zinc-800"><td class="py-2 text-zinc-500">{{ i + 1 }}</td><td>{{ p.name }}</td><td class="text-zinc-400">{{ p.category }}</td><td class="text-right tabular-nums">{{ p.units }}</td><td class="text-right tabular-nums">{{ p.income | price }}</td><td class="text-right tabular-nums">{{ p.share }}%</td></tr>
              }
            </tbody>
          </table>
          @if (products().length > 10) {
            <button type="button" (click)="all.set(!all())" class="mt-3 text-sm text-accent underline">{{ all() ? t('Ver solo los 10 primeros', 'Show top 10 only') : t('Ver los ', 'Show all ') + products().length + t(' vendidos', ' sold') }}</button>
          }
        }
      </section>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-cat">
          <h2 id="d-cat" class="font-display text-xl">{{ t('Por categoría', 'By category') }}</h2>
          <ul class="mt-3 space-y-3 text-sm">
            @for (c of categories(); track c.id) {
              <li>
                <div class="flex justify-between gap-3"><span>{{ c.name }}</span><span class="tabular-nums text-zinc-300">{{ c.units }} {{ t('uds', 'units') }} · {{ c.income | price }} · {{ c.share }}%</span></div>
                <div class="mt-1 h-2 overflow-hidden rounded-full bg-zinc-800" aria-hidden="true"><div class="h-full bg-accent" [style.width.%]="c.share"></div></div>
              </li>
            } @empty { <li class="text-zinc-300">{{ t('Sin ventas en el periodo.', 'No sales in this period.') }}</li> }
          </ul>
        </section>

        <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-status">
          <h2 id="d-status" class="font-display text-xl">{{ t('Pedidos y cupones', 'Orders and coupons') }}</h2>
          <ul class="mt-3 space-y-1 text-sm">
            @for (s of statuses(); track $index) { <li class="flex justify-between"><span>{{ s.label }}</span><span class="tabular-nums">{{ s.count }}</span></li> }
          </ul>
          <h3 class="mt-4 text-sm font-semibold">{{ t('Cupones usados', 'Coupons used') }}</h3>
          <ul class="mt-2 space-y-1 text-sm">
            @for (c of coupons(); track c.code) { <li class="flex justify-between"><code>{{ c.code }}</code><span class="tabular-nums">{{ c.count }}</span></li> }
            @empty { <li class="text-zinc-300">{{ t('Ninguno en el periodo.', 'None in this period.') }}</li> }
          </ul>
        </section>

        <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-none">
          <h2 id="d-none" class="font-display text-xl">{{ t('Sin ventas en el periodo', 'No sales in this period') }} ({{ unsold().length }})</h2>
          <ul class="mt-3 max-h-56 divide-y divide-zinc-800 overflow-y-auto text-sm" tabindex="0" aria-labelledby="d-none">
            @for (p of unsold(); track p.id) { <li class="flex justify-between gap-3 py-2"><a [routerLink]="['/admin/products', p.id]" class="truncate hover:underline">{{ p.name }}</a><span class="shrink-0 text-zinc-400">{{ p.stock }} {{ t('uds', 'units') }}</span></li> }
          </ul>
        </section>

        <section class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5" aria-labelledby="d-stock">
          <h2 id="d-stock" class="font-display text-xl">{{ t('Stock bajo (hoy)', 'Low stock (today)') }}</h2>
          <ul class="mt-3 max-h-56 divide-y divide-zinc-800 overflow-y-auto text-sm" tabindex="0" aria-labelledby="d-stock">
            @for (p of lowStock(); track p.id) { <li class="flex justify-between gap-3 py-2"><a [routerLink]="['/admin/products', p.id]" class="truncate hover:underline">{{ p.name }}</a><span class="shrink-0 text-amber-300">{{ p.stock === 0 ? t('Agotado', 'Sold out') : p.stock + t(' uds', ' units') }}</span></li> }
            @empty { <li class="py-2 text-zinc-300">{{ t('Todo con stock suficiente.', 'Everything is well stocked.') }}</li> }
          </ul>
        </section>
      </div>
    }

    <app-data-transfer [range]="range()" (imported)="data.reload()" />
  `,
})
export class AdminDashboardPage {
  protected readonly t = t;
  private readonly orders = inject(OrdersService);
  private readonly catalog = inject(CatalogService);

  protected readonly periods = PERIODS;
  protected readonly todayInput = toInput(new Date());
  protected readonly days = signal(30);
  protected readonly custom = signal<Range | null>(null);
  protected readonly dateError = signal('');
  protected readonly all = signal(false);

  protected readonly range = computed(() => this.custom() ?? lastDays(this.days()));
  protected readonly inputFrom = computed(() => toInput(this.range().from));
  protected readonly inputTo = computed(() => toInput(this.range().to));
  protected readonly length = computed(() => dayCount(this.range()));
  protected readonly rangeLabel = computed(() => {
    const f = (d: Date) => d.toLocaleDateString(t('es-ES', 'en-US'), { day: 'numeric', month: 'long', year: 'numeric' });
    return `${f(this.range().from)} ${t('al', 'to')} ${f(this.range().to)}`;
  });

  protected readonly data = rxResource({
    stream: () => {
      const page = (n: number) => this.catalog.getProducts({ page: n, pageSize: 50 });
      return forkJoin({
        orders: this.orders.adminList(),
        // Todas las páginas: el backend entrega como máximo 50 por petición.
        products: page(1).pipe(
          expand((r) => (r.items.length && r.page * r.pageSize < r.total ? page(r.page + 1) : EMPTY)),
          map((r) => r.items),
          reduce((acc, items) => [...acc, ...items], [] as Product[]),
        ),
      });
    },
  });
  protected readonly errorText = computed(() => errorMessage(this.data.error()));

  private readonly catalogList = computed(() => (this.data.hasValue() ? this.data.value().products : []));
  private readonly allOrders = computed(() => (this.data.hasValue() ? this.data.value().orders : []));
  private readonly current = computed(() => this.allOrders().filter((o) => inRange(o.createdAt, this.range())));
  protected readonly now = computed(() => totals(this.current()));
  private readonly before = computed(() => {
    const range = previousRange(this.range());
    return totals(this.allOrders().filter((o) => inRange(o.createdAt, range)));
  });

  protected readonly kpis = computed(() => {
    const a = this.now();
    const b = this.before();
    const compare = (label: string, value: number, previous: number, text: string, goodWhenUp = true) => {
      const change = previous ? Math.round(((value - previous) / previous) * 100) : 0;
      const hint = !previous ? t('Sin datos del periodo anterior', 'No data for the previous period') : `${change > 0 ? '▲' : change < 0 ? '▼' : '='} ${Math.abs(change)}% ${t('frente al anterior', 'vs. previous')}`;
      return { label, value: text, hint, trend: goodWhenUp ? change : -change };
    };
    return [
      compare(t('Ingresos', 'Revenue'), a.income, b.income, money.format(a.income)),
      compare(t('Pedidos', 'Orders'), a.orders, b.orders, String(a.orders)),
      compare(t('Unidades vendidas', 'Units sold'), a.units, b.units, String(a.units)),
      compare(t('Ticket medio', 'Average order'), a.ticket, b.ticket, money.format(a.ticket)),
      compare(t('Descuentos dados', 'Discounts given'), a.discounts, b.discounts, money.format(a.discounts), false),
      compare(t('Cancelados', 'Cancelled'), a.cancelled, b.cancelled, String(a.cancelled), false),
    ];
  });

  protected readonly bars = computed(() => {
    const list = series(this.current(), this.range());
    const max = Math.max(...list.map((b) => b.income), 0);
    return list.map((b) => ({ ...b, pct: max ? Math.max(1, (b.income / max) * 100) : 1 }));
  });
  protected readonly products = computed(() => salesByProduct(this.current(), this.catalogList()));
  protected readonly shown = computed(() => (this.all() ? this.products() : this.products().slice(0, 10)));
  protected readonly categories = computed(() => salesByCategory(this.products()));
  protected readonly unsold = computed(() => {
    const sold = new Set(this.products().map((p) => p.id));
    return this.catalogList().filter((p) => !sold.has(String(p.id)));
  });
  protected readonly lowStock = computed(() => this.catalogList().filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock));
  protected readonly statuses = computed(() =>
    (Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((s) => ({ label: ORDER_STATUS_META[s].label, count: countByStatus(this.current(), s) })),
  );
  protected readonly coupons = computed(() => {
    const m = new Map<string, number>();
    for (const o of this.current()) if (o.couponCode && o.status !== 'CANCELLED') m.set(o.couponCode, (m.get(o.couponCode) ?? 0) + 1);
    return [...m].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count);
  });

  protected pick(days: number): void {
    this.custom.set(null);
    this.days.set(days);
    this.dateError.set('');
  }

  protected applyDates(event: Event, from: string, to: string): void {
    event.preventDefault();
    if (!from || !to || from > to) {
      this.dateError.set(t('Elige las dos fechas; “Desde” no puede ser posterior a “Hasta”.', 'Pick both dates; “From” cannot be later than “To”.'));
      return;
    }
    this.dateError.set('');
    this.custom.set({ from: parseDay(from), to: parseDay(to) });
  }
}
