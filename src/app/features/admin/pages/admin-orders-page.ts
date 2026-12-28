import { t } from '../../../core/i18n/i18n';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrdersService } from '../../orders/data-access/orders.service';
import { AdminNav } from '../ui/admin-nav';
import { ORDER_STATUS_META, Order, OrderStatus } from '../../orders/models/order.models';

@Component({
  selector: 'app-admin-orders-page',
  imports: [DatePipe, PricePipe, Spinner, StateMessage, AdminNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-nav />
    <h1 class="mb-6 text-2xl font-bold tracking-tight">{{ t('Pedidos (admin)', 'Orders (admin)') }}</h1>
    @if (actionError()) { <p role="alert" class="mb-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ actionError() }}</p> }
    @if (pending(); as p) {
      <div class="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" (click)="cancelChange()" (keydown.escape)="cancelChange()">
        <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc" class="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-xl" (click)="$event.stopPropagation()">
          <h2 id="confirm-title" class="text-lg font-bold">{{ t('¿Cambiar el estado del pedido?', 'Change the order status?') }}</h2>
          <p id="confirm-desc" class="mt-2 text-sm text-zinc-300">
            {{ t('Pedido', 'Order') }} <span class="font-mono">{{ p.order.id }}</span>: {{ t('de', 'from') }} <strong>{{ meta[p.order.status].label }}</strong> {{ t('a', 'to') }} <strong>{{ meta[p.status].label }}</strong>.
            @if (p.status === 'CANCELLED') { {{ t('Al cancelarlo se devuelve el stock y el cupón.', 'Cancelling it restores the stock and the coupon.') }} }
            @else if (p.order.status === 'CANCELLED') { {{ t('Se reactivará el pedido: se volverá a descontar el stock y el cupón (falla si ya no hay stock suficiente).', 'The order will be reactivated: stock and coupon are deducted again (it fails if there is not enough stock).') }} }
          </p>
          <div class="mt-6 flex justify-end gap-2">
            <button #cancelBtn type="button" (click)="cancelChange()" class="min-h-11 rounded-lg border border-zinc-600 px-4 py-2 text-sm hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-accent-hover">{{ t('Cancelar', 'Cancel') }}</button>
            <button type="button" (click)="confirmChange()" class="min-h-11 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Sí, cambiar', 'Yes, change') }}</button>
          </div>
        </div>
      </div>
    }
    @if (orders.isLoading()) {
      <app-spinner [label]="t('Cargando pedidos…', 'Loading orders…')" />
    } @else if (orders.error()) {
      <app-state-message kind="error" [title]="t('No se pudieron cargar los pedidos', 'Couldn’t load the orders')" [message]="errorText()" [actionLabel]="t('Reintentar', 'Retry')" (action)="orders.reload()" />
    } @else if ((orders.value() ?? []).length === 0) {
      <app-state-message [title]="t('No hay pedidos', 'No orders')" />
    } @else {
      <div class="overflow-x-auto rounded-2xl border border-zinc-700 bg-zinc-900">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">{{ t('Pedidos', 'Orders') }}</caption>
          <thead class="bg-zinc-900 text-zinc-300"><tr><th scope="col" class="p-3">#</th><th scope="col" class="p-3">{{ t('Fecha', 'Date') }}</th><th scope="col" class="p-3">Total</th><th scope="col" class="p-3">{{ t('Estado', 'Status') }}</th></tr></thead>
          <tbody class="divide-y divide-zinc-800">
            @for (o of orders.value(); track o.id) {
              <tr>
                <td class="p-3">{{ o.id }}</td>
                <td class="p-3">{{ o.createdAt | date: 'short' }}</td>
                <td class="p-3">{{ o.total | price }}</td>
                <td class="p-3">
                  <label [for]="'st-' + o.id" class="sr-only">{{ t('Estado del pedido', 'Order status') }} {{ o.id }}</label>
                  <select [id]="'st-' + o.id" (change)="onStatusChange(o, $event)" class="rounded-lg border border-zinc-700 px-2 py-1">
                    @for (s of statuses; track s) { <option [value]="s" [selected]="s === o.status">{{ meta[s].label }}</option> }
                  </select>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class AdminOrdersPage {
  protected readonly t = t;
  private readonly service = inject(OrdersService);
  protected readonly orders = rxResource({ stream: () => this.service.adminList() });
  protected readonly errorText = computed(() => errorMessage(this.orders.error()));
  protected readonly actionError = signal('');
  protected readonly statuses = Object.keys(ORDER_STATUS_META) as OrderStatus[];
  protected readonly meta = ORDER_STATUS_META;

  protected readonly pending = signal<{ order: Order; status: OrderStatus } | null>(null);

  /** No se aplica el cambio hasta que el admin lo confirme; el select vuelve al estado actual. */
  protected onStatusChange(o: Order, e: Event): void {
    const select = e.target as HTMLSelectElement;
    const status = select.value as OrderStatus;
    select.value = o.status;
    if (status !== o.status) this.pending.set({ order: o, status });
  }

  protected cancelChange(): void {
    this.pending.set(null);
  }

  protected confirmChange(): void {
    const p = this.pending();
    this.pending.set(null);
    if (p) this.setStatus(p.order, p.status);
  }

  private setStatus(o: Order, status: OrderStatus): void {
    this.actionError.set('');
    this.service.adminSetStatus(o.id, status).subscribe({
      next: () => this.orders.reload(),
      error: (e: unknown) => {
        this.actionError.set(errorMessage(e, t('No se pudo cambiar el estado.', 'Couldn’t change the status.')));
        this.orders.reload();
      },
    });
  }
}
