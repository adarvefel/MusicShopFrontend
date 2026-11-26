import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-client';
import { PricePipe } from '../../../shared/pipes/price.pipe';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { OrdersService } from '../../orders/data-access/orders.service';
import { ORDER_STATUS_META, Order, OrderStatus } from '../../orders/models/order.models';

@Component({
  selector: 'app-admin-orders-page',
  imports: [DatePipe, PricePipe, RouterLink, Spinner, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="mb-4 flex gap-4 text-sm font-medium" aria-label="Administración">
      <a routerLink="/admin/orders" class="underline">Pedidos</a>
      <a routerLink="/admin/products" class="hover:underline">Productos</a>
    </nav>
    <h1 class="mb-6 text-2xl font-bold tracking-tight">Pedidos (admin)</h1>
    @if (actionError()) { <p role="alert" class="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">{{ actionError() }}</p> }
    @if (orders.isLoading()) {
      <app-spinner label="Cargando pedidos…" />
    } @else if (orders.error()) {
      <app-state-message kind="error" title="No se pudieron cargar los pedidos" [message]="errorText()" actionLabel="Reintentar" (action)="orders.reload()" />
    } @else if ((orders.value() ?? []).length === 0) {
      <app-state-message title="No hay pedidos" />
    } @else {
      <div class="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">Pedidos</caption>
          <thead class="bg-zinc-50 text-zinc-600"><tr><th scope="col" class="p-3">#</th><th scope="col" class="p-3">Fecha</th><th scope="col" class="p-3">Total</th><th scope="col" class="p-3">Estado</th></tr></thead>
          <tbody class="divide-y divide-zinc-100">
            @for (o of orders.value(); track o.id) {
              <tr>
                <td class="p-3">{{ o.id }}</td>
                <td class="p-3">{{ o.createdAt | date: 'short' }}</td>
                <td class="p-3">{{ o.total | price }}</td>
                <td class="p-3">
                  <label [for]="'st-' + o.id" class="sr-only">Estado del pedido {{ o.id }}</label>
                  <select [id]="'st-' + o.id" (change)="onStatusChange(o, $event)" class="rounded-lg border border-zinc-300 px-2 py-1">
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
  private readonly service = inject(OrdersService);
  protected readonly orders = rxResource({ stream: () => this.service.adminList() });
  protected readonly errorText = computed(() => errorMessage(this.orders.error()));
  protected readonly actionError = signal('');
  protected readonly statuses = Object.keys(ORDER_STATUS_META) as OrderStatus[];
  protected readonly meta = ORDER_STATUS_META;

  protected onStatusChange(o: Order, e: Event): void {
    this.setStatus(o, (e.target as HTMLSelectElement).value as OrderStatus);
  }

  private setStatus(o: Order, status: OrderStatus): void {
    this.actionError.set('');
    this.service.adminSetStatus(o.id, status).subscribe({
      next: () => this.orders.reload(),
      error: (e: unknown) => {
        this.actionError.set(errorMessage(e, 'No se pudo cambiar el estado.'));
        this.orders.reload();
      },
    });
  }
}
